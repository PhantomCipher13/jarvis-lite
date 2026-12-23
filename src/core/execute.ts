import { ProviderError } from '../providers/types.ts';
import { DAY_LIMIT, DEFAULT_MODEL, MINUTE_LIMIT, type Env } from '../config/env.ts';
import { type Repository, type Lease, type Changes } from '../memory/repository.ts';
import { ExecutionBudget, type limits } from '../intelligence/budget.ts';
import { capabilities } from '../intelligence/runtime.ts';
import { retrieveEvidence, evidence, synthesize } from '../research/synthesis.ts';
import { ResearchCache } from '../research/cache.ts';
import { ModelRegistry } from '../providers/registry.ts';
import { TavilyResearchProvider } from '../research/provider.ts';
import { respond } from './commands.ts';
import { publicAnswer } from '../voice/public.ts';
import { preference, speechReady, voiceSettings } from '../voice/worker.ts';
import { calendarCommand, configured } from '../calendar/oauth.ts';
import { calendarSource } from '../calendar/availability.ts';

// The adapter supplies an authenticated lease. No owner or delivery target is parsed from text.
type Request = { text: string; limited: boolean; repliedRequest?: string } & (
  | { channel: 'telegram'; voice?: boolean; spokenRequest?: string; voiceNotice?: string }
  | { channel: 'web'; chat?:boolean; voice?: never; spokenRequest?: never; voiceNotice?: never }
);
export async function execute(request: Request, lease: Lease, repo: Repository, env: Env, fetcher: typeof fetch,
  policy: ReturnType<typeof limits>, deadline: number): Promise<{text:string; changes?:Changes; spoken?:string}> {
  const model = env.GEMINI_MODEL || DEFAULT_MODEL;
  const {spokenRequest='',voiceNotice}=request;
  const budget = new ExecutionBudget(env.DB, lease, policy);
  const external = budget.fetcher(fetcher);
  const cache = new ResearchCache(env.DB);
  const search = env.TAVILY_API_KEY ? budget.research(new TavilyResearchProvider(env.TAVILY_API_KEY, external)) : undefined;
  const registry=new ModelRegistry(env,budget,external);
  const ai=registry.enabled?registry:undefined;
  const manifest = async (brief = false) => {
    const settings = await repo.settings(lease.owner);
    const voice=request.channel!=='telegram'?'unavailable on web':speechReady(env)?(await preference(env,lease.owner)??'off'):'disabled';
    const calendar=configured(env)?(await env.DB.prepare('SELECT 1 FROM calendar_grants WHERE owner=?').bind(lease.owner).first()?'connected':'disconnected'):'disabled';
    return capabilities(model, !!registry.adapters.gemini&&registry.order.includes('gemini'), !!search, !!settings.history_enabled, settings.retention_days, policy, brief, request.channel)+'\nVoice: '+voice+'. Read-only Calendar: '+calendar+'.\n'+(await registry.settings('')).text;
  };
  // Whisper may end the prefix with a sentence boundary. A recognized
  // public intent must never fall through to history-aware chat.
  const publicIntent=/^public\s+voice\b/i.test(spokenRequest);
  const publicQuestion=spokenRequest.match(/^public\s+voice\s+question[\s,.:;!?\u2013\u2014-]+(.+)$/i)?.[1]?.trim();
  const revoke=!request.voice && /^(?:\/(?:restrict|unshare) [1-9]\d{0,15}|\/(?:voice|providers|context|notifications|focus) off|\/calendar disconnect|\/proactive stop)$/i.test(request.text.trim());
  const result = request.limited && !revoke
    ? { text: 'Local request limit reached (' + MINUTE_LIMIT + '/minute, ' + DAY_LIMIT + '/UTC day). Try again after the window resets.' }
    : voiceNotice ? {text:voiceNotice}
    : !request.voice && /^\/providers(?:\s|$)/i.test(request.text) ? await registry.settings(request.text.slice(10).trim().toLowerCase())
    : publicQuestion && !publicQuestion.startsWith('/') && /[\p{L}\p{N}]/u.test(publicQuestion)
      ? await publicAnswer(publicQuestion,ai)
    : publicIntent ? {text:'Say “Public voice question” followed by one standalone public question.'}
    : request.channel==='telegram' && !request.voice && /^\/voice(?:\s|$)/i.test(request.text) ? await voiceSettings(env,lease,request.text.slice(6).trim().toLowerCase())
    : request.channel==='telegram' && !request.voice && /^\/calendar(?:\s|$)/i.test(request.text) ? await calendarCommand(env,lease,request.text.slice(9).trim(),external)
    : await respond(request.text, lease, {
      webChat:request.channel==='web'&&request.chat,
      repo, model:registry.order.filter(id=>registry.adapters[id]).map(id=>id==='gemini'?model:'Workers AI public text').join(' then '), calendar:calendarSource(env,external,policy.operations,deadline,lease.updateId),
      ai, manifest, trace: budget.trace, repliedRequest: request.repliedRequest,
      research: search && { research: async (query, retained, cacheOnly) => {
        const saved = retained?.query===query && typeof retained.report==='string' && retained.report.length<=6000 && evidence(retained.report).length
          ? retained.report : undefined;
        const cached = saved ?? await cache.get(lease.owner, query, policy.cacheSeconds);
        if(!cached && cacheOnly)throw new ProviderError('The earlier search completed, but its evidence is no longer available. Start a new /plan with the public topic to authorize a fresh search.');
        const report = cached || await retrieveEvidence(query,topic=>search.research(topic));
        if(cached)budget.trace.cached=true;
        else await cache.put(lease.owner, query, report, policy.cacheSeconds);
        if(report.length<=6000&&evidence(report).length)budget.trace.researchRecord={query,report};
        return synthesize(query, report, ai, budget.trace);
      } },
      usage:() => budget.report(), clearCache:() => cache.clear(lease.owner),
    });
  const publicSpeech='spoken' in result && typeof result.spoken==='string'?result.spoken:undefined;
  let reply = result.text;
  if(registry.order.includes('workers-ai')&&budget.trace.contributors.length)reply+='\n\nInference: '+budget.trace.contributors.map(c=>c.purpose+' by '+c.provider).join(', ')+'.';
  return {text:reply,changes:'changes' in result?result.changes:undefined,spoken:publicSpeech};
}
