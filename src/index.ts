import { DAY_LIMIT, MINUTE_LIMIT, owners, type Env } from './config/env.ts';
import { Repository } from './memory/repository.ts';
import { limits } from './intelligence/budget.ts';
import { VERSION } from './intelligence/runtime.ts';
import { ResearchCache } from './research/cache.ts';
import { authenticates } from './security/input.ts';
import { tick } from './scheduling/engine.ts';
import { execute } from './core/execute.ts';
import { web, privateHeaders } from './web/api.ts';
import { chunks, numberedChunks, privateMessage, sendText, type InboundMessage } from './telegram/messages.ts';

import { deliverSpeech, preference, speechReady, spokenSummary, transcribe, voiceFailure } from './voice/worker.ts';
import { callback } from './calendar/oauth.ts';
import { naturalExecutive } from './executive/commands.ts';

const BODY_LIMIT = 64 * 1024;
const status = (code: number) => new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } });

async function readUpdate(request: Request): Promise<unknown> {
  if (!request.body || Number(request.headers.get('content-length')) > BODY_LIMIT) return status(413);
  const reader = request.body.getReader();
  const buffer = new Uint8Array(BODY_LIMIT);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > BODY_LIMIT - length) {
        await reader.cancel();
        return status(413);
      }
      buffer.set(value, length);
      length += value.byteLength;
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)));
  } catch {
    return status(400);
  } finally {
    reader.releaseLock();
  }
}

async function processMessage(msg: InboundMessage, env: Env, fetcher: typeof fetch): Promise<Response> {
  if (!env.TELEGRAM_BOT_TOKEN || !env.DB) return status(503);
  const repo = new Repository(env.DB);
  const claim = await repo.claim(msg.owner, msg.updateId, MINUTE_LIMIT, DAY_LIMIT);
  if (claim.kind === 'done') return status(200);
  if (claim.kind === 'busy') return status(503);
  const lease = claim.lease;
  try {
    const deadline=Date.now()+limits(env).milliseconds;
    let spokenRequest='';
    let publicSpeech:string|undefined;
    let reply: string;
    let cursor: number;
    let format = 1;
    if (claim.kind === 'send') {
      reply = claim.reply;
      cursor = claim.cursor;
      format = claim.format;
    } else {
      const policy = limits(env);
      let voiceNotice:string|undefined;
      if(msg.voice!==undefined && !claim.limited){
        if(!msg.voice)voiceNotice='Use an Ogg Opus voice note of up to 30 seconds and 384 KiB.';
        else try{
          msg.text=await transcribe(env,lease,msg.voice,fetcher,deadline);
          spokenRequest=msg.text;
          policy.operations=Math.max(0,policy.operations-1);
          policy.milliseconds=Math.max(0,deadline-Date.now());
          if(msg.text.startsWith('/'))voiceNotice='Please type slash commands and approvals in Telegram.';
          const parsed=naturalExecutive(msg.text);
          if(parsed?.[0]==='/task'){
            if(parsed[1].startsWith('add '))msg.text='/job task '+parsed[1].slice(4);
            else voiceNotice='Please confirm task changes using a typed command.';
          }
        }catch(error){voiceNotice=voiceFailure(error);}
      }
      const result=await execute({channel:'telegram',text:msg.text,limited:claim.limited,
        repliedRequest:msg.repliedRequest,voice:msg.voice!==undefined,spokenRequest,voiceNotice},
        lease,repo,env,fetcher,policy,deadline);
      publicSpeech=result.spoken;
      reply=result.text;
      cursor = 0;
      await repo.stage(lease, reply, result.changes);
    }
    const parts = format ? numberedChunks(reply) : chunks(reply);
    let audioOnly=false;
    if(spokenRequest && speechReady(env) && cursor===0)try{
      const mode=await preference(env,msg.owner);
      if(mode==='both'||mode==='spoken'){
        const summary=publicSpeech?{text:publicSpeech,full:true}:spokenSummary(reply,spokenRequest);
        const delivered=await deliverSpeech(env,lease,summary.text,fetcher,deadline);
        audioOnly=delivered && mode==='spoken' && summary.full;
      }
    }catch{ /* The staged written reply remains available if optional audio fails. */ }
    for (let i = audioOnly?parts.length:cursor; i < parts.length; i++) {
      await sendText(env.TELEGRAM_BOT_TOKEN, msg.owner, parts[i], fetcher);
      await repo.checkpoint(lease, i + 1);
    }
    await repo.complete(lease);
    return status(200);
  } catch {
    await repo.release(lease);
    return status(503);
  }
}

export async function handle(request: Request, env: Env, fetcher: typeof fetch = fetch): Promise<Response> {
  const path = new URL(request.url).pathname;
  if(path.startsWith('/api/v1/')||path==='/app'||path.startsWith('/app/')){
    try{return await web(request,env,fetcher)}
    catch{return Response.json({error:'unavailable'},{status:503,headers:privateHeaders})}
  }
  if(path==='/calendar/callback'){try{return await callback(request,env);}catch{return status(400);}}
  if (path === '/health' && request.method === 'GET') return Response.json({ service: 'jarvis-lite', status: 'ok' }, {headers:{'X-Jarvis-Version':VERSION,'Cache-Control':'no-store'}});
  if (path !== '/telegram') return status(404);
  if (request.method !== 'POST') return status(405);
  try {
    if (!env.TELEGRAM_WEBHOOK_SECRET || !await authenticates(request.headers.get('X-Telegram-Bot-Api-Secret-Token'), env.TELEGRAM_WEBHOOK_SECRET)) return status(403);
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return status(415);
    const update = await readUpdate(request);
    if (update instanceof Response) return update;
    const msg = privateMessage(update, owners(env.TELEGRAM_OWNER_IDS));
    return msg ? await processMessage(msg, env, fetcher) : status(200);
  } catch {
    // Never log Request, env, thrown fetch errors (Telegram URL includes the token), or D1 bindings.
    return status(503);
  }
}

export default {
  fetch(request: Request, env: Env) { return handle(request, env); },
  async scheduled(event: {cron?:string}, env: Env) {
    if(event.cron==='*/15 * * * *'){await tick(env);return;}
    await new Repository(env.DB).cleanup();
    await env.DB.prepare('DELETE FROM calendar_sessions WHERE rowid IN (SELECT rowid FROM calendar_sessions WHERE expires<=unixepoch() LIMIT 64)').run();
    await env.DB.prepare("DELETE FROM calendar_usage WHERE rowid IN (SELECT rowid FROM calendar_usage WHERE day<date('now','-8 days') LIMIT 64)").run();
    await env.DB.prepare("DELETE FROM voice_attempts WHERE rowid IN (SELECT rowid FROM voice_attempts WHERE day<date('now','-8 days') LIMIT 64)").run();
    await env.DB.prepare("DELETE FROM review_obstacles WHERE rowid IN (SELECT rowid FROM review_obstacles WHERE day<date('now','-30 days') LIMIT 64)").run();
    await env.DB.prepare("DELETE FROM schedule_runs WHERE id IN (SELECT r.id FROM schedule_runs r JOIN schedules s ON s.id=r.schedule WHERE r.started<unixepoch()-30*86400 AND (s.next_at<>r.due OR s.enabled=0) LIMIT 100)").run();
    await env.DB.prepare("DELETE FROM focus_deferrals WHERE rowid IN (SELECT rowid FROM focus_deferrals WHERE day<date('now','-30 days') LIMIT 64)").run();
    await new ResearchCache(env.DB).cleanup();
    await env.DB.prepare('DELETE FROM provider_usage WHERE rowid IN (SELECT rowid FROM provider_usage WHERE created_at < ? LIMIT 64)').bind(Math.floor(Date.now()/1000) - 8*86400).run();
  },
};
