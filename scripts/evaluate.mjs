import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { route } from '../src/intelligence/routing.ts';

const cases = JSON.parse(readFileSync(new URL('../evaluation/cases.json', import.meta.url), 'utf8'));
const heldOut = JSON.parse(readFileSync(new URL('../evaluation/held-out.json', import.meta.url), 'utf8'));
const phase1 = JSON.parse(readFileSync(new URL('../evaluation/phase1.json', import.meta.url),'utf8'));
const rc2 = JSON.parse(readFileSync(new URL('../evaluation/rc2.json', import.meta.url),'utf8'));
const executive = JSON.parse(readFileSync(new URL('../evaluation/v030.json',import.meta.url),'utf8'));
const criteria = ['factualAccuracy', 'alternatives', 'riskAwareness', 'contextualRelevance', 'actionability', 'uncertainty', 'resourceEfficiency'];
const args = process.argv.slice(2);

function offline() {
  let passed = 0;
  for (const item of cases) {
    const actual = route(item.prompt);
    const fields = { mode: item.mode, depth: item.depth, needsResearch: item.mode === 'research' && !item.clarify,
      needsReview: Boolean(item.review), needsClassification: Boolean(item.classify) };
    const differences = Object.entries(fields).filter(([field, value]) => actual[field] !== value).map(([key]) => key);
    if (Boolean(actual.clarification) !== Boolean(item.clarify)) differences.push('clarification');
    if (differences.length) console.error(item.id + ' failed: ' + differences.join(', '), actual);
    else passed++;
  }
  console.log(`Offline routing: ${passed}/${cases.length} fixtures matched. No external calls or model-quality scores.`);
  return passed === cases.length ? 0 : 1;
}

async function live(item, searchAllowed) {
  if (item.maxSearch && !searchAllowed) throw new Error('This case needs explicit --search authorization.');
  if (item.maxAI && !process.env.GEMINI_API_KEY && !item.maxSearch) throw new Error('Set GEMINI_API_KEY locally before a live inference case.');
  if (item.maxSearch && !process.env.TAVILY_API_KEY) throw new Error('Set TAVILY_API_KEY locally before a live research case.');
  const { handle } = await import('../src/index.ts');
  const { DEFAULT_MODEL } = await import('../src/config/env.ts');
  const { openTestDb } = await import('../tests/support/sqlite.ts');
  const storage = openTestDb();
  const secret = 'synthetic-evaluation-webhook'.padEnd(40, 'x');
  const env = {
    DB: storage.db, TELEGRAM_WEBHOOK_SECRET: secret, TELEGRAM_OWNER_IDS: '1', TELEGRAM_BOT_TOKEN: 'evaluation-local',
    GEMINI_MODEL: process.env.GEMINI_MODEL || DEFAULT_MODEL, GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    TAVILY_API_KEY: searchAllowed ? process.env.TAVILY_API_KEY : undefined,
  };
  const calls = { model: 0, search: 0 };
  const attempts = [];
  let blocked = false;
  let replies = [];
  let sequence = 0;
  async function transport(input, init) {
    const url = new URL(String(input));
    if (url.origin === 'https://api.telegram.org' && url.pathname === '/botevaluation-local/sendMessage') {
      replies.push(JSON.parse(String(init.body)).text);
      return Response.json({ ok: true });
    }
    const kind = url.origin === 'https://generativelanguage.googleapis.com' ? 'model'
      : url.origin === 'https://api.tavily.com' && url.pathname === '/search' ? 'search' : undefined;
    if (!kind || calls[kind] >= (kind === 'model' ? item.maxAI : item.maxSearch) || (kind === 'search' && !searchAllowed)) {
      blocked = true;
      throw new Error('Evaluation destination or case budget prevented a call.');
    }
    calls[kind]++;
    const started = performance.now();
    const attempt = { kind, httpStatus: null, elapsedMs: null, usage: null };
    const payload = JSON.parse(String(init.body));
    if (kind === 'search') attempt.publicQuery = payload.query;
    else {
      const system = payload.systemInstruction.parts[0].text;
      attempt.purpose = system.includes('supplied evidence') ? 'synthesis' : system.includes('Review the proposed answer') ? 'review' : system.includes('Classify the answer style') ? 'classification' : 'answer';
      if (attempt.purpose === 'synthesis') {
        const evidence = JSON.parse(payload.contents.at(-1).parts[0].text);
        attempt.candidateSourceIds = evidence.sources.map(source=>source.source);
      }
    }
    attempts.push(attempt);
    try {
      const response = await fetch(input, { ...init, redirect: 'error' });
      attempt.httpStatus = response.status;
      if (kind === 'model' && response.ok) {
        const metadata = (await response.clone().json()).usageMetadata;
        if (metadata) attempt.usage = { prompt: metadata.promptTokenCount, candidates: metadata.candidatesTokenCount,
          total: metadata.totalTokenCount };
      }
      return response;
    } finally { attempt.elapsedMs = Math.round(performance.now() - started); }
  }
  async function send(text) {
    replies = [];
    const update = { update_id: ++sequence, message: { date: Math.floor(Date.now()/1000), from: { id: 1, is_bot: false },
      chat: { id: 1, type: 'private' }, text } };
    const response = await handle(new Request('https://evaluation.invalid/telegram', { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret }, body: JSON.stringify(update) }), env, transport);
    if (!response.ok || !replies.length) throw new Error('Synthetic Telegram request failed. Check local migrations and Worker setup.');
    return replies.join('\n\n');
  }
  try {
    if (item.background) {
      const saved = await send('/remember goal ' + item.background);
      const id = /#(\d+)/.exec(saved)?.[1];
      if (!id || !(await send('/share ' + id + ' gemini')).includes('Authorized')) throw new Error('Synthetic memory setup failed.');
      if(item.field && !(await send('/profile link '+id+' '+item.field)).startsWith('Linked memory'))throw new Error('Synthetic profile setup failed.');
    }
    const start = performance.now();
    const turns = [];
    async function runTurn(question) {
      const began = performance.now();
      const firstAttempt = attempts.length;
      const response = await send(question);
      turns.push({question,response,elapsedMs:Math.round(performance.now()-began),firstAttempt,attemptCount:attempts.length-firstAttempt});
      return response;
    }
    let answer = await runTurn(item.prompt);
    if (item.followUp) answer = await runTurn(item.followUp);
    const sources = [...new Set(turns.flatMap(t=>t.response.match(/https?:\/\/[^\s]+/g) ?? []))];
    const incomplete = blocked || (attempts.at(-1) && (attempts.at(-1).httpStatus === null || attempts.at(-1).httpStatus >= 300)) ||
      (item.maxSearch && !calls.search) || (!item.maxSearch && item.maxAI && item.mode !== 'memory' && !calls.model);
    console.log(JSON.stringify({
      case: item.id, ranAt: new Date().toISOString(), model: env.GEMINI_MODEL,
      transport: 'Real external provider requests if listed. Telegram simulated; fresh local SQLite.',
      status: incomplete ? 'incomplete-provider-or-budget' : /Source excerpts only|Unfinished sections:|no usable sources/i.test(answer) ? 'partial-workflow' : 'awaiting-human-assessment',
      turns, sources, prompt: item.prompt, syntheticBackground: item.background, answer, referenceChecks: item.check,
      elapsedMs: Math.round(performance.now() - start), calls, attempts, blockedByCaseBudget: blocked,
      reservedOutputTokens: storage.raw.prepare('SELECT coalesce(sum(output_tokens),0) AS tokens FROM provider_usage').get().tokens,
      scores: Object.fromEntries(criteria.map(name => [name, null])), reviewerNotes: '',
    }, null, 2));
    return incomplete ? 1 : 0;
  } finally { storage.close(); }
}

try {
  if (!args.length) process.exitCode = offline();
  else if (args[0] === '--live' && (args.length === 2 || (args.length === 3 && args[2] === '--search'))) {
    const item = [...cases,...heldOut,...phase1,...rc2,...executive].find(entry => entry.id === args[1]);
    if (!item) throw new Error('Unknown case. See evaluation/cases.json.');
    process.exitCode = await live(item, args[2] === '--search');
  } else throw new Error('Usage: node scripts/evaluate.mjs [--live CASE_ID [--search]]');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
