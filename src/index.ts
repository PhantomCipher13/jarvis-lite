import { DAY_LIMIT, DEFAULT_MODEL, MINUTE_LIMIT, owners, type Env } from './config/env.ts';
import { Repository } from './memory/repository.ts';
import { ExecutionBudget, limits } from './intelligence/budget.ts';
import { ResearchCache } from './research/cache.ts';
import { GeminiProvider } from './providers/gemini.ts';
import { TavilyResearchProvider } from './research/provider.ts';
import { authenticates } from './security/input.ts';
import { respond } from './telegram/commands.ts';
import { chunks, privateMessage, sendText, type InboundMessage } from './telegram/messages.ts';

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
    let reply: string;
    let cursor: number;
    if (claim.kind === 'send') {
      reply = claim.reply;
      cursor = claim.cursor;
    } else {
      const model = env.GEMINI_MODEL || DEFAULT_MODEL;
      const policy = limits(env);
      const budget = new ExecutionBudget(env.DB, lease, policy);
      const external = budget.fetcher(fetcher);
      const cache = new ResearchCache(env.DB);
      const search = env.TAVILY_API_KEY ? budget.research(new TavilyResearchProvider(env.TAVILY_API_KEY, external)) : undefined;
      const result = claim.limited
        ? { text: 'Local request limit reached (' + MINUTE_LIMIT + '/minute, ' + DAY_LIMIT + '/UTC day). Try again after the window resets.' }
        : await respond(msg.text, lease, {
          repo, model,
          ai: env.GEMINI_API_KEY ? budget.model(new GeminiProvider(env.GEMINI_API_KEY, model, external)) : undefined,
          research: search && { research: async query => {
            const cached = await cache.get(msg.owner, query, policy.cacheSeconds);
            if (cached) return cached;
            const report = await search.research(query);
            await cache.put(msg.owner, query, report, policy.cacheSeconds);
            return report;
          } },
          usage:() => budget.report(), clearCache:() => cache.clear(msg.owner),
        });
      reply = result.text;
      cursor = 0;
      await repo.stage(lease, reply, result.changes);
    }
    const parts = chunks(reply);
    for (let i = cursor; i < parts.length; i++) {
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
  if (path === '/health' && request.method === 'GET') return Response.json({ service: 'jarvis-lite', status: 'ok' });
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
  async scheduled(_event: unknown, env: Env) {
    await new Repository(env.DB).cleanup();
    await new ResearchCache(env.DB).cleanup();
    await env.DB.prepare('DELETE FROM provider_usage WHERE created_at < ?').bind(Math.floor(Date.now()/1000) - 8*86400).run();
  },
};
