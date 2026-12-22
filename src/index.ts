import { ProviderError } from './providers/types.ts';
import { DAY_LIMIT, DEFAULT_MODEL, MINUTE_LIMIT, owners, type Env } from './config/env.ts';
import { Repository } from './memory/repository.ts';
import { ExecutionBudget, limits } from './intelligence/budget.ts';
import { capabilities, VERSION } from './intelligence/runtime.ts';
import { retrieveEvidence, evidence, synthesize } from './research/synthesis.ts';
import { ResearchCache } from './research/cache.ts';
import { ModelRegistry } from './providers/registry.ts';
import { TavilyResearchProvider } from './research/provider.ts';
import { authenticates } from './security/input.ts';
import { tick } from './scheduling/engine.ts';
import { respond } from './telegram/commands.ts';
import { chunks, numberedChunks, privateMessage, sendText, type InboundMessage } from './telegram/messages.ts';

import { publicAnswer } from './voice/public.ts';
import { deliverSpeech, preference, speechReady, spokenSummary, transcribe, voiceSettings } from './voice/worker.ts';
import { callback, calendarCommand, configured } from './calendar/oauth.ts';
import { calendarSource } from './calendar/availability.ts';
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
      const model = env.GEMINI_MODEL || DEFAULT_MODEL;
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
        }catch{voiceNotice='Voice transcription unavailable. Check /voice or send your request as text.';}
      }
      const budget = new ExecutionBudget(env.DB, lease, policy);
      const external = budget.fetcher(fetcher);
      const cache = new ResearchCache(env.DB);
      const search = env.TAVILY_API_KEY ? budget.research(new TavilyResearchProvider(env.TAVILY_API_KEY, external)) : undefined;
      const registry=new ModelRegistry(env,budget,external);
      const ai=registry.enabled?registry:undefined;
      const manifest = async (brief = false) => {
        const settings = await repo.settings(msg.owner);
        const voice=speechReady(env)?(await preference(env,msg.owner)??'off'):'disabled';
        const calendar=configured(env)?(await env.DB.prepare('SELECT 1 FROM calendar_grants WHERE owner=?').bind(msg.owner).first()?'connected':'disconnected'):'disabled';
        return capabilities(model, !!registry.adapters.gemini&&registry.order.includes('gemini'), !!search, !!settings.history_enabled, settings.retention_days, policy, brief)+'\nVoice: '+voice+'. Read-only Calendar: '+calendar+'.\n'+(await registry.settings('')).text;
      };
      // Whisper may end the prefix with a sentence boundary. A recognized
      // public intent must never fall through to history-aware chat.
      const publicIntent=/^public\s+voice\b/i.test(spokenRequest);
      const publicQuestion=spokenRequest.match(/^public\s+voice\s+question[\s,.:;!?\u2013\u2014-]+(.+)$/i)?.[1]?.trim();
      const revoke=msg.voice===undefined && /^(?:\/(?:restrict|unshare) [1-9]\d{0,15}|\/(?:voice|providers|context|notifications|focus) off|\/calendar disconnect|\/proactive stop)$/i.test(msg.text.trim());
      const result = claim.limited && !revoke
        ? { text: 'Local request limit reached (' + MINUTE_LIMIT + '/minute, ' + DAY_LIMIT + '/UTC day). Try again after the window resets.' }
        : voiceNotice ? {text:voiceNotice}
        : msg.voice===undefined && /^\/providers(?:\s|$)/i.test(msg.text) ? await registry.settings(msg.text.slice(10).trim().toLowerCase())
        : publicQuestion && !publicQuestion.startsWith('/') && /[\p{L}\p{N}]/u.test(publicQuestion)
          ? await publicAnswer(publicQuestion,ai)
        : publicIntent ? {text:'Say “Public voice question” followed by one standalone public question.'}
        : msg.voice===undefined && /^\/voice(?:\s|$)/i.test(msg.text) ? await voiceSettings(env,lease,msg.text.slice(6).trim().toLowerCase())
        : msg.voice===undefined && /^\/calendar(?:\s|$)/i.test(msg.text) ? await calendarCommand(env,lease,msg.text.slice(9).trim(),external)
        : await respond(msg.text, lease, {
          repo, model:registry.order.filter(id=>registry.adapters[id]).map(id=>id==='gemini'?model:'Workers AI public text').join(' then '), calendar:calendarSource(env,external,policy.operations,deadline,lease.updateId),
          ai, manifest, trace: budget.trace, repliedRequest: msg.repliedRequest,
          research: search && { research: async (query, retained, cacheOnly) => {
            const saved = retained?.query===query && typeof retained.report==='string' && retained.report.length<=6000 && evidence(retained.report).length
              ? retained.report : undefined;
            const cached = saved ?? await cache.get(msg.owner, query, policy.cacheSeconds);
            if(!cached && cacheOnly)throw new ProviderError('The earlier search completed, but its evidence is no longer available. Start a new /plan with the public topic to authorize a fresh search.');
            const report = cached || await retrieveEvidence(query,topic=>search.research(topic));
            if(cached)budget.trace.cached=true;
            else await cache.put(msg.owner, query, report, policy.cacheSeconds);
            if(report.length<=6000&&evidence(report).length)budget.trace.researchRecord={query,report};
            return synthesize(query, report, ai, budget.trace);
          } },
          usage:() => budget.report(), clearCache:() => cache.clear(msg.owner),
        });
      publicSpeech='spoken' in result && typeof result.spoken==='string'?result.spoken:undefined;
      reply = result.text;
      if(registry.order.includes('workers-ai')&&budget.trace.contributors.length)reply+='\n\nInference: '+budget.trace.contributors.map(c=>c.purpose+' by '+c.provider).join(', ')+'.';
      cursor = 0;
      await repo.stage(lease, reply, 'changes' in result?result.changes:undefined);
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
