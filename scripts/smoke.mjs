// Run the release bundle in workerd, with a fresh local D1 and intercepted outbound HTTP.
import assert from 'node:assert/strict';
import { mkdir, mkdtempDisposable, readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Miniflare } from 'miniflare';
import {fixtureAccess,requestId} from '../tests/support/access.mjs';
const access=await fixtureAccess();

const script = await readFile(new URL('../dist/index.js', import.meta.url), 'utf8');
const migrations = new URL('../migrations/', import.meta.url);
const webhookSecret = 'local-runtime-fixture'.padEnd(40, 'x');
const replies = [];
let modelCalls = 0;
let unavailable=false;
let searches = 0;

async function outbound(request) {
  if(request.url===access.certURL)return Response.json(access.keys);
  const host = new URL(request.url).hostname;
  if(host==='oauth2.googleapis.com'){
    assert.equal(new URL(request.url).pathname,'/token');
    const params=new URLSearchParams(await request.text());assert.equal(params.get('grant_type'),'authorization_code');
    return Response.json({scope:'https://www.googleapis.com/auth/calendar.freebusy',refresh_token:'fixture-refresh',access_token:'fixture-access',expires_in:3600});
  }
  if(host==='www.googleapis.com'){
    assert.equal(new URL(request.url).pathname,'/calendar/v3/freeBusy');
    assert.deepEqual((await request.json()).items,[{id:'primary'}]);return Response.json({calendars:{primary:{busy:[]}}});
  }
  const body = await request.json();
  if (host === 'api.telegram.org') {
    assert.equal(body.chat_id, '51');
    replies.push(body.text);
    return Response.json({ ok: true, result: { message_id: replies.length } });
  }
  if (host === 'generativelanguage.googleapis.com') {
    modelCalls++;
    if(unavailable)return new Response(null,{status:503});
    if (body.systemInstruction.parts[0].text.includes('supplied evidence')) {
      const text = JSON.stringify({claims:[{source:1,answer:'D1 uses SQL.',quote:'D1 uses SQL.'}]});
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
    }
    assert.match(body.contents.at(-1).parts[0].text, /weekend/);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Build a single page this weekend.' }] } }] });
  }
  if (host === 'api.tavily.com') {
    searches++;
    return Response.json({ results: [{ title: 'D1 guide', url: 'https://docs.example.org/d1', content: 'D1 uses SQL.' }] });
  }
  throw new Error('Unexpected outbound service in runtime test');
}

const binding = value => ({ type: 'text', value });
const localState = resolve('.wrangler');
await mkdir(localState, { recursive: true });
await using databaseDir = await mkdtempDisposable(join(localState, 'smoke-'));
const runtime = new Miniflare({
  host: '127.0.0.1', cf: false, telemetry: { enabled: false }, enableDevRegistry: false,
  resourcePersistencePath: databaseDir.path,
  workers: [{
    config: {
      name: 'jarvis-smoke', compatibilityDate: '2026-01-01',
      manifest: { mainModule: 'index.js', modules: { 'index.js': { type: 'esm', contents: script } } },
      env: {
        ...Object.fromEntries(Object.entries(access.settings).map(([k,v])=>[k,binding(v)])),
        DB: { type: 'd1', id: '00000000-0000-0000-0000-000000000001' },
        TELEGRAM_WEBHOOK_SECRET: binding(webhookSecret), TELEGRAM_OWNER_IDS: binding('51'),
        CALENDAR_ENABLED: binding('1'), GOOGLE_CLIENT_ID: binding('fixture'), GOOGLE_CLIENT_SECRET: binding('fixture'),
        CALENDAR_ENCRYPTION_KEY: binding(btoa('x'.repeat(32))), CALENDAR_REDIRECT_URI: binding('https://local.test/calendar/callback'),
        TELEGRAM_BOT_TOKEN: binding('fixture'), GEMINI_API_KEY: binding('fixture'), TAVILY_API_KEY: binding('fixture'),
      },
    },
    dev: { outboundService: { type: 'fetcher', handler: outbound } },
  }],
});

function update(id, text, owner = 51, secret = webhookSecret) {
  return runtime.dispatchFetch('http://local.test/telegram', {
    method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret },
    body: JSON.stringify({ update_id: id, message: {
      date: Math.floor(Date.now() / 1000), from: { id: owner, is_bot: false }, chat: { id: owner, type: 'private' }, text,
    } }),
  });
}

try {
  const db = await runtime.getD1Database('DB');
  const names = (await readdir(migrations)).filter(file => file.endsWith('.sql')).sort();
  for (const file of names) {
    const migration = await readFile(new URL(file, migrations), 'utf8');
    const statements = migration.replace(/^\s*--.*$/gm, '').split(';').map(sql => sql.trim()).filter(Boolean);
    for (const sql of statements) await db.prepare(sql).run();
  }
  assert.equal((await runtime.dispatchFetch('http://local.test/health')).status, 200);
  assert.equal((await update(1, '/memories', 51, 'invalid')).status, 403);
  assert.equal((await update(2, '/memories', 99)).status, 200);
  assert.equal(replies.length, 0);
  assert.equal((await update(3, '/remember project Campus portfolio')).status, 200);
  assert.equal((await update(3, '/remember project Campus portfolio')).status, 200);
  assert.equal(replies.length, 1);
  assert.equal((await update(4, '/projects')).status, 200);
  assert.match(replies.at(-1), /Campus portfolio/);
  assert.equal((await update(5, '/decide How should I spend one weekend?')).status, 200);
  assert.equal(replies.at(-1), 'Build a single page this weekend.');
  assert.equal((await update(6, '/research What is D1?')).status, 200);
  assert.match(replies.at(-1), /https:\/\/docs\.example\.org\/d1/);
  assert.equal(modelCalls, 2);
  assert.equal(searches, 1);
  assert.equal(await db.prepare('SELECT count(*) AS n FROM memories').first('n'), 1);
  assert.equal(await db.prepare("SELECT count(*) AS n FROM deliveries WHERE state = 'done' AND reply IS NULL").first('n'), 4);
  assert.equal((await update(7, '/share 1 gemini')).status, 200);
  assert.match(replies.at(-1), /Authorized/);
  assert.equal(await db.prepare('SELECT share_provider FROM memories WHERE id=1').first('share_provider'), 'gemini');
  assert.equal((await update(8, '/restrict 1')).status, 200);
  assert.equal((await update(9, '/ask 1 What next?')).status, 200);
  assert.match(replies.at(-1), /restricted/);
  assert.equal(modelCalls, 2);
  assert.equal((await update(10, 'What are the current Cloudflare D1 quotas?')).status, 200);
  assert.equal(searches, 2);
  assert.equal((await update(11, '/usage')).status, 200);
  assert.match(replies.at(-1), /Search calls 2\/10/);
  assert.equal((await update(12, '/task add Draft synthetic assignment | minutes=30')).status,200);
  assert.equal((await update(12, '/task add Draft synthetic assignment | minutes=30')).status,200);
  assert.equal((await db.prepare('SELECT count(*) n FROM executive_tasks').first()).n,1);
  assert.equal((await update(13,'/today 2037-01-12 09:00-12:00')).status,200);
  assert.match(replies.at(-1),/Suggested.*Draft synthetic assignment/);
  assert.equal((await update(14,'/goal add Synthetic milestone goal')).status,200);
  assert.equal((await db.prepare('SELECT count(*) n FROM executive_goals').first()).n,1);
  await db.prepare("INSERT INTO notification_settings(owner,enabled) VALUES('51',1)").run();
  await db.prepare("INSERT INTO schedules(id,owner,workflow,input,timezone,recurrence,anchor,next_at,check_at,created,updated) VALUES(999,'51','reminder','Synthetic due reminder','Asia/Kolkata','once',unixepoch(),unixepoch(),unixepoch(),unixepoch(),unixepoch())").run();
  const worker=await runtime.getWorker('jarvis-smoke');
  await worker.scheduled({cron:'*/15 * * * *'});
  await worker.scheduled({cron:'*/15 * * * *'});
  assert.equal(replies.filter(text=>text==='Synthetic due reminder').length,1);
  // Advance the synthetic admission window before exercising the OAuth round trip.
  await db.prepare('UPDATE deliveries SET created_at=created_at-90').run();
  assert.equal((await update(15,'/calendar connect')).status,200);
  const state=new URL(replies.at(-1).split('\n').at(-1)).searchParams.get('state');
  const redirect='https://local.test/calendar/callback?state='+state+'&code=synthetic-code';
  const browser=await runtime.dispatchFetch(redirect);assert.equal(browser.status,200);
  assert.equal((await runtime.dispatchFetch(redirect)).status,400);
  const proof=(await browser.text()).split(' ').pop();
  assert.equal((await update(16,'/calendar confirm '+proof)).status,200);assert.match(replies.at(-1),/Calendar connected/);
  assert.equal((await update(17,'/replan 2037-01-12 09:00-12:00')).status,200);assert.match(replies.at(-1),/Calendar availability checked/);
  assert.equal((await update(18,'/voice')).status,200);assert.match(replies.at(-1),/unavailable/);
  unavailable=true;
  const before=modelCalls;
  assert.equal((await update(19,'/plan Explain photosynthesis')).status,200);assert.match(replies.at(-1),/Unfinished sections/);
  assert.equal(modelCalls,before+2);
  assert.equal((await update(19,'/plan Explain photosynthesis')).status,200);
  assert.equal((await update(20,'/providers')).status,200);assert.match(replies.at(-1),/cooling down/);
  assert.equal((await update(21,'Calculate 84 divided by 2')).status,200);assert.equal(replies.at(-1),'42');
  assert.equal(modelCalls,before+2);
  assert.equal((await db.prepare("SELECT count(*) n FROM provider_usage WHERE update_id=19 AND provider='gemini' AND outcome='unavailable'").first()).n,2);
  await db.prepare('UPDATE deliveries SET created_at=created_at-90').run();
  const headers={'content-type':'application/json',origin:access.settings.WEB_ORIGIN,'sec-fetch-site':'same-origin','idempotency-key':requestId()};
  const create=()=>runtime.dispatchFetch(access.settings.WEB_ORIGIN+'/api/v1/tasks/create',{
    method:'POST',headers,body:JSON.stringify({title:'Channel smoke',minutes:17})
  });
  assert.equal((await create()).status,403);
  headers['cf-access-jwt-assertion']=await access.sign();
  const created=await create();assert.equal(created.status,200);
  assert.equal((await created.json()).applied,true);
  assert.equal((await create()).status,409);
  assert.equal((await update(22,'/tasks')).status,200);assert.match(replies.at(-1),/Channel smoke/);
  assert.equal((await db.prepare("SELECT count(*) n FROM deliveries WHERE update_id LIKE 'web:%' AND state='done' AND reply IS NULL").first()).n,1);
  console.log('Runtime smoke passed for authenticated decisions, research, permissions, replay, scheduled events, Calendar OAuth, free/busy planning, provider outages and signed web-to-Telegram tasks.');
} finally {
  await runtime.dispose();
}
