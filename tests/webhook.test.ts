import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { handle } from '../src/index.ts';
import type { Env } from '../src/config/env.ts';
import { chunks, numberedChunks, privateMessage, sendText } from '../src/telegram/messages.ts';
import { openTestDb } from './support/sqlite.ts';

const secret = 'unit-test-only-webhook-secret'.padEnd(40, 'x');
const telegram = 'api.telegram.org';
const google = 'generativelanguage.googleapis.com';
const tavily = 'api.tavily.com';

test('Telegram send rejects a redirect without forwarding the token or message', async () => {
  const attempts: string[] = [];
  await assert.rejects(sendText('synthetic', '71', 'hello', async (url, init) => {
    attempts.push(String(url));
    assert.equal(init?.redirect, 'manual');
    return Response.redirect('https://redirect-target.invalid', 307);
  }), /Telegram delivery failed/);
  assert.deepEqual(attempts, ['https://api.telegram.org/botsynthetic/sendMessage']);
});

function setup(t: TestContext) {
  const { db, raw, close } = openTestDb();
  t.after(close);
  const env: Env = {
    DB: db, TELEGRAM_OWNER_IDS: '71,72', TELEGRAM_WEBHOOK_SECRET: secret,
    TELEGRAM_BOT_TOKEN: 'test-token', GEMINI_API_KEY: 'test-key', TAVILY_API_KEY: 'test-key',
  };
  const received: { host: string; data: any }[] = [];
  const state = { modelText: 'Build the smaller project first.', failedSend: 0, sendAttempts: 0, modelStatus: 200, modelSequence: [] as number[] };
  const fetcher: typeof fetch = async (input, init) => {
    const host = new URL(String(input)).hostname;
    const data = JSON.parse(String(init?.body));
    received.push({ host, data });
    if (host === telegram) {
      state.sendAttempts++;
      if (state.sendAttempts === state.failedSend) return new Response(null, { status: 502 });
      return Response.json({ ok: true, result: { message_id: state.sendAttempts } });
    }
    if (host === google) {
      return Response.json({ candidates: [{ content: { parts: [{ text: state.modelText }] }, finishReason: 'STOP' }] },
        { status: state.modelSequence.shift() ?? state.modelStatus });
    }
    if (host === tavily) return Response.json({ results: [{
      title: 'D1 limits', url: 'https://docs.example.org/d1', content: 'The database has a daily read limit.',
    }] });
    throw new Error('Unexpected network destination');
  };
  function createUpdate(updateId: number, text: string, owner = 71) {
    return { update_id: updateId, message: {
      date: Math.floor(Date.now() / 1000), chat: { id: owner, type: 'private' },
      from: { id: owner, is_bot: false }, text,
    } };
  }
  function webhook(body: string, auth = secret) {
    return handle(new Request('https://worker.example/telegram', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': auth },
      body,
    }), env, fetcher);
  }
  const msg = (n: number, text: string, owner?: number) => webhook(JSON.stringify(createUpdate(n, text, owner)));
  const calls = (host: string) => received.filter(call => call.host === host).map(call => call.data);
  const latestReply = () => calls(telegram).at(-1)?.text as string;
  return { env, raw, state, received, msg, webhook, createUpdate, calls, latestReply };
}

test('public liveness, method, authentication and input bounds are enforced before work', async t => {
  const h = setup(t);
  const health = await handle(new Request('https://worker.example/health'), h.env);
  assert.deepEqual(await health.json(), { service: 'jarvis-lite', status: 'ok' });
  assert.equal(health.headers.get('X-Jarvis-Version'), '1.0.0-rc.5.1');
  assert.equal(health.headers.get('Cache-Control'), 'no-store');
  assert.equal((await handle(new Request('https://worker.example/'), h.env)).status, 404);
  assert.equal((await handle(new Request('https://worker.example/telegram'), h.env)).status, 405);
  assert.equal((await h.webhook('{', 'wrong')).status, 403);
  assert.equal((await h.webhook('{')).status, 400);
  assert.equal((await h.webhook(' '.repeat(66_000))).status, 413);
  assert.equal((await handle(new Request('https://worker.example/telegram', {
    method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': secret }, body: '{}',
  }), h.env)).status, 415);
  assert.equal(h.received.length, 0);
});

test('unauthorized sender, group, stale, bot and edited messages receive no private data or provider access', async t => {
  const h = setup(t);
  const valid = h.createUpdate(1, '/memories').message;
  for (const message of [
    { ...valid, from: { id: 12, is_bot: false }, chat: { type: 'private', id: 12 } },
    { ...valid, chat: { type: 'group', id: 71 } }, { ...valid, chat: { type: 'private', id: 72 } },
    { ...valid, from: { id: 71, is_bot: true } }, { ...valid, date: valid.date - 90000 },
    { ...valid, date: valid.date + 500 }, { ...valid, date: null },
  ]) assert.equal((await h.webhook(JSON.stringify({ update_id: 1, message }))).status, 200);
  await h.webhook(JSON.stringify({ update_id: 1, edited_message: valid }));
  assert.equal(h.received.length, 0);
  assert.equal(h.raw.prepare('SELECT count(*) AS n FROM deliveries').get()?.n, 0);
  h.env.TELEGRAM_OWNER_IDS = '';
  assert.equal((await h.msg(1, '/memories')).status, 503);
  assert.equal(h.received.length, 0);
});

test('authorized Telegram conversation and decision use the model and replay exactly once after acknowledgement', async t => {
  const h = setup(t);
  assert.equal((await h.msg(3, '/decide Portfolio or CRM with one free weekend?')).status, 200);
  assert.equal(h.latestReply(), h.state.modelText);
  assert.match(h.calls(google)[0].systemInstruction.parts[0].text, /Use this decision workflow/);
  assert.match(h.calls(google)[0].contents[0].parts[0].text, /one free weekend/);
  assert.equal(h.calls(telegram)[0].chat_id, '71');
  assert.equal((await h.msg(3, 'same delivery')).status, 200);
  assert.equal(h.calls(google).length, 1);
  assert.equal(h.calls(telegram).length, 1);
  assert.equal((await h.msg(4, 'How long?')).status, 200);
  assert.equal(h.calls(google)[1].contents.length, 1);
  assert.equal(h.raw.prepare('SELECT count(*) AS n FROM turns').get()?.n, 0);
});

test('save, list, select, edit and delete across requests without leaking saved items to other owners or ordinary chat', async t => {
  const h = setup(t);
  await h.msg(1, '/remember project Student showcase');
  const id = /#(\d+)/.exec(h.latestReply())![1];
  await h.msg(2, '/projects');
  assert.match(h.latestReply(), /Student showcase/);
  await h.msg(3, '/find showcase');
  assert.match(h.latestReply(), /Student showcase/);
  await h.msg(4, '/edit ' + id + ' Gallery milestone');
  await h.msg(5, '/view ' + id);
  assert.match(h.latestReply(), /Gallery milestone/);
  await h.msg(6, '/view ' + id, 72);
  assert.match(h.latestReply(), /could not find/);
  await h.msg(7, 'What should I build?');
  assert.doesNotMatch(JSON.stringify(h.calls(google)), /Gallery milestone/);
  await h.msg(8, '/ask ' + id + ' What is the next step?');
  assert.match(JSON.stringify(h.calls(google).at(-1)), /Gallery milestone/);
  await h.msg(9, '/forget ' + id);
  await h.msg(10, '/memories');
  assert.match(h.latestReply(), /No saved items/);
  assert.equal(h.calls(google).length, 2);
});

test('opt-in context survives requests, excludes research and selected memory, and can be cleared', async t => {
  const h = setup(t);
  await h.msg(1, '/context on');
  await h.msg(2, 'We can spend one weekend');
  await h.msg(3, '/research site:docs.example.org database limits');
  assert.match(h.latestReply(), /https:\/\/docs\.example\.org\/d1/);
  assert.equal(h.calls(google).length, 2);
  assert.doesNotMatch(JSON.stringify(h.calls(google).at(-1)), /one weekend/);
  assert.doesNotMatch(JSON.stringify(h.calls(tavily)), /weekend/);
  await h.msg(4, '/remember project Student showcase');
  const id = /#(\d+)/.exec(h.latestReply())![1];
  await h.msg(5, '/ask ' + id + ' Which task?');
  assert.doesNotMatch(JSON.stringify(h.calls(google).at(-1)), /one weekend/);
  await h.msg(6, 'How should we split the time?');
  const contents = h.calls(google).at(-1).contents;
  assert.deepEqual(contents.map((m: {role: string}) => m.role), ['user', 'model', 'user']);
  assert.match(JSON.stringify(contents), /one weekend/);
  assert.doesNotMatch(JSON.stringify(contents), /docs\.example|showcase/);
  await h.msg(7, '/clear');
  await h.msg(8, 'Hello again');
  assert.equal(h.calls(google).at(-1).contents.length, 1);
  await h.msg(9, '/context off');
  assert.equal(h.raw.prepare('SELECT count(*) AS n FROM turns').get()?.n, 0);
});

test('retry after failed second Telegram chunk uses staged reply, avoids a second model call', async t => {
  const h = setup(t);
  h.state.modelText = 'a'.repeat(3899) + '🌱' + 'b'.repeat(400);
  h.state.failedSend = 2;
  assert.equal((await h.msg(1, 'Explain the plan')).status, 503);
  assert.equal((await h.msg(1, 'Explain the plan')).status, 200);
  assert.equal(h.calls(google).length, 1);
  const parts = chunks(h.state.modelText);
  assert.equal(parts.join(''), h.state.modelText);
  const numbered = numberedChunks(h.state.modelText);
  assert.deepEqual(h.calls(telegram).map(call => call.text), [numbered[0], numbered[1], numbered[1]]);
  assert.equal(h.raw.prepare('SELECT reply FROM deliveries').get()?.reply, null);
});

test('missing search, upstream quota, credential-like text and oversized chat produce actionable local replies', async t => {
  const h = setup(t);
  delete h.env.TAVILY_API_KEY;
  await h.msg(1, '/research current internship eligibility');
  assert.match(h.latestReply(), /No search was run/);
  assert.doesNotMatch(h.latestReply(), /https?:/);
  h.state.modelStatus = 429;
  await h.msg(2, 'Compare these frameworks');
  assert.match(h.latestReply(), /quota/);
  await h.msg(3, '/remember note password=unit-test');
  assert.match(h.latestReply(), /credential/);
  await h.msg(4, 'x'.repeat(3001));
  assert.match(h.latestReply(), /shorten/);
  assert.equal(h.calls(google).length, 1);
  assert.equal(h.calls(tavily).length, 0);
  assert.equal(h.raw.prepare('SELECT count(*) AS n FROM memories').get()?.n, 0);
  delete h.env.GEMINI_API_KEY;
  await h.msg(5, '/status');
  assert.match(h.latestReply(), /missing Gemini key/);
  assert.match(h.latestReply(), /missing Tavily key/);
});

test('burst limit prevents subsequent paid-capable provider requests for that owner', async t => {
  const h = setup(t);
  for (let i = 1; i <= 12; i++) await h.msg(i, '/help');
  await h.msg(13, 'New question');
  assert.match(h.latestReply(), /request limit reached/);
  assert.equal(h.calls(google).length, 0);
  await h.msg(14, 'Hi', 72);
  assert.equal(h.calls(google).length, 1);
});

test('one transient 503 retries only inference, charges both reservations and never repeats delivery', async t=>{
  const h=setup(t); h.state.modelSequence=[503,200];
  await h.msg(1,'/trace Explain a small pilot');
  assert.equal(h.calls(google).length,2);
  assert.equal(h.calls(telegram).length,1);
  assert.match(h.latestReply(),/Model attempts\/results 2\/1 · transient retry attempted/);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM provider_usage').get()!.n,2);
  await h.msg(1,'/trace Explain a small pilot');
  assert.equal(h.calls(google).length,2);
  assert.equal(h.calls(telegram).length,1);
});

test('persistent 503 saves only authorized state and stops after the single retry',async t=>{
  const h=setup(t); h.state.modelStatus=503;
  await h.msg(1,'/plan Explain a small pilot');
  assert.equal(h.calls(google).length,2);
  assert.match(h.latestReply(),/temporarily unavailable.*503/s);
  assert.match(h.latestReply(),/Unfinished sections: 1/);
  h.state.modelStatus=200;
  await h.msg(20,'/continue');assert.equal(h.calls(google).length,2);assert.match(h.latestReply(),/cooldown/);
  h.raw.prepare('UPDATE model_health SET cooldown_until=unixepoch()-1').run();
  await h.msg(21,'/continue');
  assert.equal(h.calls(google).length,3);
  assert.doesNotMatch(h.latestReply(),/Unfinished sections/);
});

test('a transient error cannot exceed remaining model, output, operation or time budgets', async t=>{
  for (const limit of [{MAX_MODEL_CALLS_PER_DAY:'1'}, {MAX_OUTPUT_TOKENS_PER_DAY:'800'}, {MAX_EXTERNAL_CALLS_PER_UPDATE:'1'}, {MAX_EXECUTION_MS:'900'}]) {
    const h=setup(t);Object.assign(h.env,limit);h.state.modelStatus=503;
    await h.msg(1,'Explain a small pilot');
    assert.equal(h.calls(google).length,1);
    assert.match(h.latestReply(),/temporarily unavailable/);
    const pending=JSON.parse(String(h.raw.prepare('SELECT payload FROM pending_plans').get()!.payload));
    assert.equal(pending.original,undefined);
  }
  const h=setup(t);h.state.modelStatus=429;
  await h.msg(1,'Explain a small pilot');
  assert.equal(h.calls(google).length,1);assert.match(h.latestReply(),/usage limit/);
});

function dual(h:ReturnType<typeof setup>){
  const prompts:Record<string,unknown>[]=[];
  Object.assign(h.env,{WORKERS_INFERENCE_ENABLED:'1',SECONDARY_INFERENCE:'workers-ai'});
  h.env.AI={async run(_model,input){prompts.push(input);return {response:'A synthetic public answer.',usage:{prompt_tokens:33,completion_tokens:7}};}};
  return prompts;
}
test('public fallback uses an isolated envelope, records each provider and does not replay inference',async t=>{
  const h=setup(t),prompts=dual(h);
  await h.msg(1,'/providers on');
  h.state.modelStatus=503;
  await h.msg(2,'Explain photosynthesis');
  assert.match(h.latestReply(),/A synthetic public answer[\s\S]*answer by workers-ai/);
  assert.equal(h.calls(google).length,1);assert.equal(prompts.length,1);
  assert.doesNotMatch(JSON.stringify(prompts),/D1|Calendar:|recent context/i);
  await h.msg(2,'Explain photosynthesis');
  assert.equal(prompts.length,1);
  assert.deepEqual({...h.raw.prepare("SELECT reported_input,reported_output FROM provider_usage WHERE provider='workers-ai'").get()},{reported_input:33,reported_output:7});
  assert.deepEqual(h.raw.prepare('SELECT provider,outcome FROM provider_usage ORDER BY rowid').all().map(r=>[r.provider,r.outcome]),[['gemini','unavailable'],['workers-ai','answered']]);
  await h.msg(3,'/providers off');await h.msg(4,'Explain photosynthesis');assert.equal(prompts.length,1);
});
test('one-time memory grants, history, explicit restrictions and other owners cannot fall back',async t=>{
  const h=setup(t),prompts=dual(h);await h.msg(1,'/providers on');
  await h.msg(2,'/remember note Synthetic financial note');const id=/#(\d+)/.exec(h.latestReply())![1];
  h.state.modelStatus=429;await h.msg(3,'/ask '+id+' Explain this note');assert.equal(prompts.length,0);
  await h.msg(4,'/restrict '+id);await h.msg(5,'/ask '+id+' Explain this note');assert.match(h.latestReply(),/restricted/);
  await h.msg(6,'Explain photosynthesis',72);assert.equal(prompts.length,0);
  h.raw.exec('DELETE FROM model_health');h.state.modelStatus=200;
  await h.msg(7,'/context on');await h.msg(8,'Explain a compact pilot');h.state.modelStatus=429;
  await h.msg(9,'Explain photosynthesis');assert.equal(prompts.length,0);
});

test('configured order, measured latency and remaining account allocation guide public inference',async t=>{
  const h=setup(t),prompts=dual(h);await h.msg(1,'/providers on');
  h.raw.exec("INSERT INTO model_health(provider,latency_ms) VALUES('gemini',1300),('workers-ai',250)");
  await h.msg(2,'Hello there');assert.equal(prompts.length,1);assert.equal(h.calls(google).length,0);
  await h.msg(3,'Explain photosynthesis');assert.equal(h.calls(google).length,1);
  Object.assign(h.env,{PRIMARY_INFERENCE:'workers-ai',SECONDARY_INFERENCE:'gemini'});
  await h.msg(4,'Explain basic chemistry');assert.equal(prompts.length,2);
  h.raw.exec("UPDATE provider_usage SET units=1800 WHERE provider='workers-ai'");
  await h.msg(5,'Explain basic chemistry');assert.equal(prompts.length,2);assert.equal(h.calls(google).length,2);
});
test('routine arithmetic uses exact integer operations without inference during a provider outage',async t=>{
  const h=setup(t);h.state.modelStatus=503;
  for(const [i,q,value] of [[1,'Calculate 987654321 times 987654321','975461057789971041'],[2,'What is -4 divided by 6?','-2/3'],[3,'7 / 0','Division by zero is undefined.']] as const){
    await h.msg(i,q);assert.equal(h.latestReply(),value);
  }
  assert.equal(h.received.filter(x=>x.host!==telegram).length,0);
});

test('both providers failing preserves authorized continuation, cooldowns and deterministic commands',async t=>{
  const h=setup(t);dual(h);let workersCalls=0;
  h.env.AI={async run(){workersCalls++;throw Object.assign(Error('private upstream body'),{status:503});}};
  await h.msg(1,'/providers on');h.state.modelStatus=429;
  await h.msg(2,'/plan Explain photosynthesis');
  assert.equal(workersCalls,1);assert.equal(h.calls(google).length,1);
  assert.match(h.latestReply(),/Unfinished sections: 1/);assert.doesNotMatch(h.latestReply(),/private upstream body/);
  await h.msg(3,'/continue');assert.match(h.latestReply(),/cooldown/);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM model_health WHERE cooldown_until>unixepoch()').get()!.n,2);
  await h.msg(4,'/task add Synthetic offline work');await h.msg(5,'/tasks');assert.match(h.latestReply(),/Synthetic offline work/);
  await h.msg(6,'/profile');assert.match(h.latestReply(),/profile link/);await h.msg(7,'/briefing');assert.match(h.latestReply(),/Suggested priorities/);
  await h.msg(8,'/usage');assert.match(h.latestReply(),/workers-ai: 1 attempts reserved/);
  assert.equal(h.calls(google).length,1);assert.equal(workersCalls,1);
});
test('a recovered work lease never repeats a prior unacknowledged inference reservation',async t=>{
  const h=setup(t);
  h.raw.prepare("INSERT INTO provider_usage(owner,update_id,created_at,kind,output_tokens,provider,outcome) VALUES('71',8,unixepoch(),'model',360,'gemini','reserved')").run();
  await h.msg(8,'/plan Explain photosynthesis');
  assert.match(h.latestReply(),/interrupted.*not replayed/s);assert.match(h.latestReply(),/Unfinished sections/);
  assert.equal(h.calls(google).length,0);
  await h.msg(9,'/continue');assert.equal(h.calls(google).length,1);assert.doesNotMatch(h.latestReply(),/Unfinished sections/);
});

test('time limit or exhausted per-update slots preclude fallback; filtered output cannot trigger another provider',async t=>{
  for(const cap of [{MAX_EXTERNAL_CALLS_PER_UPDATE:'1'},{MAX_EXECUTION_MS:'500'}]){
    const h=setup(t),prompts=dual(h);Object.assign(h.env,cap);await h.msg(1,'/providers on');
    h.state.modelStatus=503;await h.msg(2,'Explain photosynthesis');assert.equal(prompts.length,0);assert.equal(h.calls(google).length,1);
  }
  const h=setup(t),prompts=dual(h);await h.msg(1,'/providers on');
  h.state.modelText='The answer is verified at https://example.org/fake';await h.msg(2,'Explain photosynthesis');
  assert.match(h.latestReply(),/unverified link/);assert.equal(prompts.length,0);
});
test('a provider timeout switches once and an alternate failure cannot bounce back',async t=>{
  const h=setup(t);dual(h);Object.assign(h.env,{PRIMARY_INFERENCE:'workers-ai',SECONDARY_INFERENCE:'gemini'});
  let tries=0;h.env.AI={async run(){tries++;throw Object.assign(Error('hidden'),{httpStatusCode:504});}};
  await h.msg(1,'/providers on');h.state.modelStatus=503;await h.msg(2,'Explain photosynthesis');
  assert.equal(tries,1);assert.equal(h.calls(google).length,1);assert.match(h.latestReply(),/Unfinished sections/);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM provider_usage').get()!.n,2);
});
test('shared token headroom admits a smaller authorized public response',async t=>{
  const h=setup(t),prompts=dual(h);h.env.MAX_OUTPUT_TOKENS_PER_DAY='128';await h.msg(1,'/providers on');
  await h.msg(2,'Explain photosynthesis');assert.equal(h.calls(google).length,0);assert.equal(prompts[0]?.max_tokens,128);
  await h.msg(3,'Explain photosynthesis');assert.equal(prompts.length,1);assert.equal(h.calls(google).length,0);
});

test('externally attributed messages cannot initiate owner work or become continuation input',async t=>{
  const h=setup(t);
  for(const meta of [{forward_origin:{type:'hidden_user'}},{via_bot:{is_bot:true}},{is_automatic_forward:true}]){
    const update=h.createUpdate(18,'/remember note Synthetic quoted material');
    const result=await h.webhook(JSON.stringify({...update,message:{...update.message,...meta}}));
    assert.equal(result.status,200);
    const direct=h.createUpdate(19,'/continue');
    assert.equal(privateMessage({...direct,message:{...direct.message,reply_to_message:{...update.message,...meta}}},new Set(['71']))?.repliedRequest,undefined);
  }
  assert.equal(h.raw.prepare('SELECT count(*) n FROM memories').get()!.n,0);
  assert.equal(h.received.length,0);
});
test('typed local privacy revocation works when normal message admission is exhausted',async t=>{
  const h=setup(t);await h.msg(1,'/remember note Synthetic study project');await h.msg(2,'/share 1 gemini');
  for(let i=3;i<=12;i++)await h.msg(i,'/status');
  await h.msg(13,'/restrict 1');
  assert.deepEqual({...h.raw.prepare('SELECT restricted,share_provider FROM memories WHERE id=1').get()},{restricted:1,share_provider:null});
  await h.msg(14,'/share 1 gemini');assert.match(h.latestReply(),/request limit/i);
  assert.equal(h.calls(google).length,0);
});

test('a self-contained planning scenario does not import an unrelated shared record or prior conversation',async t=>{
  const h=setup(t);
  await h.msg(1,'/context on');
  await h.msg(2,'/remember note Synthetic workshop marker Indigo.');
  await h.msg(3,'/share 1 gemini');
  h.state.modelText='Prior marker Vermilion.';
  await h.msg(4,'Hello there');
  await h.msg(5,'A synthetic team has four hours. Recommend a feasible plan and explain the opportunity cost.');
  const request=h.calls(google).at(-1);
  assert.ok(request);
  assert.doesNotMatch(JSON.stringify(request),/Indigo|Vermilion/);
  assert.match(JSON.stringify(request),/four hours/);
});

test('a rejected personalized answer preserves its memory grant and stays out of history', async t => {
  const h = setup(t);
  await h.msg(1, '/context on');
  await h.msg(2, '/remember note The synthetic workshop builds lamps.');
  const id = h.latestReply().match(/#(\d+)/)?.[1];
  assert.ok(id);
  await h.msg(3, '/profile link '+id+' business');
  await h.msg(4, '/share '+id+' gemini');
  h.state.modelText = 'Verified source: https://example.org/';
  await h.msg(5, 'What do you know about my business?');
  assert.match(JSON.stringify(h.calls(google).at(-1)), /synthetic workshop builds lamps/);
  assert.match(h.latestReply(), /unverified link/);
  assert.equal(h.raw.prepare('SELECT count(*) AS n FROM turns').get()?.n, 0);
  h.state.modelText = 'Your workshop builds lamps.';
  await h.msg(6, 'What do you know about my business?');
  assert.match(h.latestReply(), /workshop builds lamps/);
  await h.msg(7, '/restrict '+id);
  const calls = h.calls(google).length;
  await h.msg(8, 'What do you know about my business?');
  assert.match(h.latestReply(), /restricted/i);
  assert.equal(h.calls(google).length, calls);
});
