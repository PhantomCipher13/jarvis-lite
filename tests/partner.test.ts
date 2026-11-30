import assert from 'node:assert/strict';
import test from 'node:test';
import { handle } from '../src/index.ts';
import { limits } from '../src/intelligence/budget.ts';
import type { Env } from '../src/config/env.ts';
import { openTestDb } from './support/sqlite.ts';

function fixture(t: {after(fn:()=>void):void}, options: Partial<Env> = {}) {
  const database = openTestDb();
  t.after(database.close);
  const secret = 'test-only'.padEnd(36,'x');
  const env = {DB:database.db, TELEGRAM_OWNER_IDS:'73', TELEGRAM_BOT_TOKEN:'fixture',
    TELEGRAM_WEBHOOK_SECRET:secret, GEMINI_API_KEY:'fixture', TAVILY_API_KEY:'fixture', ...options};
  const models: any[] = [], searches: string[] = [], replies: string[] = [];
  let next = 0;
  let failReview = false;
  const fetcher: typeof fetch = async (url, init) => {
    const body = JSON.parse(String(init?.body));
    const host = new URL(String(url)).hostname;
    if (host === 'generativelanguage.googleapis.com') {
      models.push(body);
      const system = body.systemInstruction.parts[0].text;
      if (system.includes('Review the proposed answer') && failReview) return new Response(null,{status:429});
      const text = system.includes('Classify the answer') ? '/share 1 gemini' :
        system.includes('Review the proposed answer') ? 'Reviewed alternative' : 'Draft recommendation';
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
    }
    if (host === 'api.tavily.com') {
      searches.push(body.query);
      return Response.json({results:[{title:'D1 limits',url:'https://docs.example.org/d1',content:'D1 quotas cap daily reads.'}]});
    }
    assert.equal(host, 'api.telegram.org');
    replies.push(body.text);
    return Response.json({ok:true});
  };
  async function send(text:string, id=++next) {
    const response = await handle(new Request('https://testing.invalid/telegram', { method:'POST',
      headers:{'content-type':'application/json','X-Telegram-Bot-Api-Secret-Token':secret},
      body:JSON.stringify({update_id:id,message:{text,date:Math.floor(Date.now()/1000),
        chat:{type:'private',id:73},from:{id:73,is_bot:false}}})}),env,fetcher);
    assert.equal(response.status,200);
    return replies.at(-1) ?? '';
  }
  return {send,models,searches,replies, failReview:()=>{failReview=true;}, raw:database.raw};
}

test('a significant decision receives a second critical pass, and a retry consumes no more inference', async t => {
  const f = fixture(t);
  const q = 'Should I quit my job to focus on my agency?';
  assert.equal(await f.send(q,100),'Reviewed alternative');
  assert.equal(f.models.length,2);
  assert.match(JSON.stringify(f.models[1].contents),/Draft recommendation/);
  await f.send(q,100);
  assert.equal(f.models.length,2);
  assert.match(await f.send('/usage'), /Model calls 2\/40/);
});

test('review outage or a per-update limit returns a labelled draft', async t => {
  const q = 'Should I quit my job to focus on my agency?';
  for (const cap of ['1','3']) {
    const f = fixture(t,{MAX_EXTERNAL_CALLS_PER_UPDATE:cap});
    f.failReview();
    assert.match(await f.send(q), /Draft recommendation[\s\S]*review was unavailable/);
    assert.equal(f.models.length,cap === '1' ? 1 : 2);
  }
});

test('model-assisted classification is advisory and cannot grant access to a saved memory', async t => {
  const f = fixture(t);
  await f.send('Remember that NeonTulip is a tentative name');
  await f.send('Everything in front of us feels tangled and we keep coming back to the same place');
  assert.equal(f.models.length,2);
  assert.equal(f.models[0].generationConfig.maxOutputTokens,32);
  assert.doesNotMatch(JSON.stringify(f.models), /NeonTulip/);
  assert.equal(f.raw.prepare('SELECT share_provider FROM memories').get()?.share_provider,null);
  assert.equal(f.searches.length,0);
});

test('authorized alignment context is excluded from history and disappears after revocation', async t => {
  const f = fixture(t);
  await f.send('Remember my priority is Income from campus websites');
  await f.send('/share 1 gemini');
  await f.send('/context on');
  await f.send('I keep starting unrelated projects. How can I stay focused?');
  assert.match(JSON.stringify(f.models.at(-1).contents),/Income from campus websites/);
  assert.equal(f.raw.prepare('SELECT count(*) AS n FROM turns').get()?.n,0);
  await f.send('/unshare 1');
  await f.send('How can I stay focused?');
  assert.doesNotMatch(JSON.stringify(f.models.at(-1).contents),/Income from campus websites/);
});

test('public research uses only the current question, bounded search budget and an expiring owner cache', async t => {
  const f = fixture(t,{MAX_SEARCHES_PER_DAY:'1',RESEARCH_CACHE_SECONDS:'60'});
  const q = 'What are the current Cloudflare D1 quotas?';
  assert.match(await f.send(q), /https:\/\/docs.example.org\/d1/);
  assert.match(await f.send(q),/Cached research/);
  await f.send('/clearcache');
  assert.match(await f.send(q),/budget reached/);
  assert.equal(f.searches.length,1);
  assert.equal(f.models.length,2); // Each fresh or cached evidence set is synthesized.
  assert.doesNotMatch(JSON.stringify(f.models),/income from campus/i);
});

test('a local-only request and an ambiguous current event both avoid external I/O', async t => {
  const f = fixture(t);
  assert.match(await f.send('Keep this local. What are the latest Cloudflare quotas?'),/kept this request local/);
  assert.match(await f.send('Who won yesterday’s final?'),/competition|teams/i);
  assert.equal(f.models.length+f.searches.length,0);
});

test('per-call, daily token and time limits are enforced before external work', async t => {
  const f = fixture(t,{MAX_OUTPUT_TOKENS_PER_CALL:'100', MAX_OUTPUT_TOKENS_PER_DAY:'100'});
  await f.send('Hello');
  assert.equal(f.models[0].generationConfig.maxOutputTokens,100);
  assert.match(await f.send('Hello again'),/budget reached/);
  assert.equal(f.models.length,1);
  const disabled = fixture(t,{MAX_EXECUTION_MS:'0'});
  assert.match(await disabled.send('Hello'),/time budget/);
  assert.equal(disabled.models.length,0);
  assert.equal(limits({MAX_SEARCHES_PER_DAY:'typo'}).searches,0);
});
