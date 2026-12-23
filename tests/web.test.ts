import test,{type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../src/index.ts';
import {Repository} from '../src/memory/repository.ts';
import {openTestDb} from './support/sqlite.ts';
import {fixtureAccess,requestId} from './support/access.mjs';
import type {Env} from '../src/config/env.ts';

const access=await fixtureAccess();
const signed=await access.sign();
function setup(t:TestContext){
  const db=openTestDb();t.after(db.close);
  const env:Env={DB:db.db,TELEGRAM_OWNER_IDS:'51,52',TELEGRAM_BOT_TOKEN:'fixture',
    TELEGRAM_WEBHOOK_SECRET:'local'.padEnd(36,'x'),GEMINI_API_KEY:'synthetic',...access.settings};
  const model:string[]=[],sent:string[]=[];
  const transport:typeof fetch=async(input,init)=>{
    const url=String(input);
    if(url===access.certURL)return Response.json(access.keys);
    if(url.startsWith('https://api.telegram.org/')){
      sent.push(JSON.parse(String(init?.body)).text);
      return Response.json({ok:true,result:{message_id:1}});
    }
    if(url.startsWith('https://generativelanguage.googleapis.com/')){
      model.push(String(init?.body));
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'Start with the prototype.'}]}}]});
    }
    throw Error('Unexpected destination');
  };
  const post=(route:string,body:unknown={},headers:Record<string,string>={},origin=access.settings.WEB_ORIGIN)=>
    handle(new Request(origin+'/api/v1/'+route,{method:'POST',
      headers:{'cf-access-jwt-assertion':signed,origin:access.settings.WEB_ORIGIN,'content-type':'application/json',
        'sec-fetch-site':'same-origin','idempotency-key':requestId(),...headers},
      body:typeof body==='string'?body:JSON.stringify(body)}),env,transport);
  const tg=async(id:number,text:string,owner=51)=>{
    const r=await handle(new Request('https://original.test/telegram',{method:'POST',
      headers:{'x-telegram-bot-api-secret-token':env.TELEGRAM_WEBHOOK_SECRET,'content-type':'application/json'},
      body:JSON.stringify({update_id:id,message:{text,date:Math.floor(Date.now()/1000),from:{id:owner,is_bot:false},chat:{type:'private',id:owner}}})}),env,transport);
    assert.equal(r.status,200);return sent.at(-1)!;
  };
  return {...db,env,model,sent,post,tg,transport};
}
test('web activation requires the signed Access application, configured owner and exact host',async t=>{
  const h=setup(t);
  for(const override of [{sub:'someone'},{email:'someone@example.invalid'},{iss:'https://else.invalid'},{aud:['another-app']},
    {type:'org'},{exp:1},{nbf:4000000000},{exp:4000000000},{iat:1},{exp:undefined}]){
    assert.equal((await h.post('tasks',{}, {'cf-access-jwt-assertion':await access.sign(override)})).status,403);
  }
  for(const token of ['','invalid',await (await fixtureAccess()).sign()]){
    assert.equal((await h.post('memory',{}, {'cf-access-jwt-assertion':token,'cf-access-authenticated-user-email':access.settings.ACCESS_EMAIL})).status,403);
  }
  assert.equal((await h.post('history',{}, {},'https://alternate.test')).status,404);
  h.env.WEB_OWNER_ID='53';assert.equal((await h.post('tasks')).status,403);
  h.env.WEB_ENABLED='0';assert.equal((await h.post('tasks')).status,404);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM deliveries').get()!.n,0);
});
test('origin, fetch metadata, body and operation checks fail before owner admission',async t=>{
  const h=setup(t);
  for(const headers of [{origin:'https://untrusted.test'},{origin:'null'},{'sec-fetch-site':'same-site'},{'sec-fetch-site':''},
    {'content-type':'text/plain'},{'content-encoding':'gzip'},{'idempotency-key':'invalid'},
    {'idempotency-key':(Date.now()-360000)+'.'+crypto.randomUUID()}]){
    const r=await h.post('capabilities',{},headers);
    assert.ok(r.status>=400);assert.equal(r.headers.get('access-control-allow-origin'),null);
  }
  for(const [route,input] of [['history',{owner:'52'}],['tasks',{page:0}],['tasks/create',{title:'example | after=1'}],
    ['chat',{text:'/providers on'}],['chat',{text:'/approve 1 invalid'}],['chat',{text:'/voice both'}],
    ['chat',{text:'x',owner:'52'}],['chat',{text:'password=example'}],['chat','{'],['history',[]],['tasks/cancel',{id:1.5}]] as const)
    assert.equal((await h.post(route,input)).status,400);
  assert.equal((await h.post('chat','x'.repeat(17000))).status,413);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM deliveries').get()!.n,0);
});
test('shared task state, owner isolation, typed changes and inert display text',async t=>{
  const h=setup(t);
  await h.tg(1,'/task add Other owner',52);
  const create=await h.post('tasks/create',{title:'<img src=x> Paper',minutes:42,priority:'high'});
  assert.equal((await create.json()).applied,true);assert.equal(h.sent.length,1);
  assert.match(await h.tg(1,'/tasks'),/Paper.*high.*42/);
  const r=await h.post('tasks');const {items}=await r.json();
  assert.equal(items.length,1);assert.match(items[0].title,/^<img/);
  assert.match(r.headers.get('cache-control')!,/no-store/);assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  assert.equal((await (await h.post('tasks/complete',{id:items[0].id})).json()).applied,true);
  assert.match(await h.tg(2,'/tasks done'),/Paper/);
  assert.equal((await (await h.post('tasks/cancel',{id:1})).json()).applied,false);
  assert.match(await h.tg(2,'/tasks',52),/Other owner/);
  await h.tg(3,'/goal add Write a book');
  assert.match((await (await h.post('goals')).json()).text,/Write a book/);
  await h.tg(4,'/today 2039-03-12 10:00-11:30');
  const planning=await (await h.post('planning')).json();
  assert.equal(planning.settings.buffer,15);assert.equal(planning.plan.day,'2039-03-12');
});
test('concurrent retries, changed payloads, negative schedule and numeric Telegram IDs stay distinct',async t=>{
  const h=setup(t),headers={'idempotency-key':requestId()};
  const once=()=>h.post('tasks/create',{title:'Once'},headers);
  assert.deepEqual((await Promise.all([once(),once()])).map(r=>r.status).sort(),[200,409]);
  assert.equal((await h.post('chat',{text:'Different payload'},headers)).status,409);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM executive_tasks').get()!.n,1);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM deliveries WHERE reply IS NOT NULL').get()!.n,0);
  const repo=new Repository(h.db),schedule=await repo.claim('51',-1);assert.equal(schedule.kind,'work');
  assert.equal((await h.post('tasks')).status,409);
  await repo.stage(schedule.lease,'scheduled');await repo.complete(schedule.lease);
  assert.match(await h.tg(1,'/tasks'),/Once/);
  assert.equal(h.model.length,0);
});
test('history, provider accounting, memory grants and revocation cross the channel boundary',async t=>{
  const h=setup(t);
  assert.equal((await (await h.post('history')).json()).enabled,false);
  await h.tg(1,'/context on');
  await h.tg(2,'/remember project Orchard bluebell');
  const id=(await (await h.post('memory')).json()).items[0].id;
  await h.tg(3,'/share '+id+' gemini');
  const key={'idempotency-key':requestId()};
  const ask=()=>h.post('chat',{text:'How should I approach the orchard prototype?'},key);
  assert.equal((await ask()).status,200);assert.equal((await ask()).status,409);
  assert.equal(h.model.length,1);assert.match(h.model[0],/bluebell/);
  assert.equal(h.raw.prepare("SELECT count(*) n FROM provider_usage WHERE update_id LIKE 'web:%'").get()!.n,1);
  assert.deepEqual((await (await h.post('history')).json()).messages,[]);
  await h.tg(4,'/restrict '+id);
  assert.deepEqual((await (await h.post('memory')).json()).items,[]);
  await h.post('chat',{text:'Give me a next step for the orchard prototype.'});
  assert.equal(h.model.length,2);assert.doesNotMatch(h.model.at(-1)!,/bluebell/);
  await h.tg(5,'/context off');
  assert.deepEqual((await (await h.post('history')).json()).messages,[]);
});
test('ordinary conversation continuity crosses transports only with active consent',async t=>{
  const h=setup(t);
  await h.tg(1,'/context on');
  await h.tg(2,'Explain how a sundial works');
  const {messages}=await (await h.post('history')).json();
  assert.equal(messages.length,2);assert.match(messages[0].text,/sundial/);
  await h.post('chat',{text:'What changes at noon?'});
  assert.match(h.model.at(-1)!,/sundial/);
  await h.tg(3,'Why does the angle matter?');
  assert.match(h.model.at(-1)!,/noon/);
  await h.tg(4,'/context off');
  assert.deepEqual((await (await h.post('history')).json()).messages,[]);
});
test('both channels share rate limits and preserve revocation while full',async t=>{
  const h=setup(t);
  assert.match((await (await h.post('capabilities')).json()).text,/owner-authenticated web/);
  await h.tg(1,'/context on');
  for(let i=0;i<10;i++)assert.equal((await h.post('tasks')).status,200);
  assert.equal((await h.post('usage')).status,429);
  assert.match(await h.tg(2,'/usage'),/limit reached/);
  await h.tg(3,'/context off');assert.equal((await new Repository(h.db).settings('51')).history_enabled,0);
});
test('a web model reservation spends the Telegram owner budget, including on retries',async t=>{
  const h=setup(t);h.env.MAX_MODEL_CALLS_PER_DAY='1';
  const headers={'idempotency-key':requestId()};
  assert.equal((await h.post('chat',{text:'Explain a lunar eclipse'},headers)).status,200);
  assert.equal(h.model.length,1);
  await h.tg(1,'Describe how a rainbow forms.');
  assert.equal(h.model.length,1);
  assert.match((await (await h.post('usage')).json()).text,/Model calls 1\/1/);
  assert.equal((await h.post('history',{},headers)).status,409);
  assert.equal(h.model.length,1);
});
test('the client and assets require Access, have restrictive CSP and never expose secrets',async t=>{
  const h=setup(t);
  for(const path of ['/app','/app/ui.js','/app/ui.css']){
    const get=(token:string)=>handle(new Request(access.settings.WEB_ORIGIN+path,
      {headers:{'cf-access-jwt-assertion':token}}),h.env,h.transport);
    assert.equal((await get('')).status,403);
    const r=await get(signed);assert.equal(r.status,200);
    assert.match(r.headers.get('content-security-policy')!,/frame-ancestors 'none'/);
    assert.match(r.headers.get('permissions-policy')!,/microphone=\(\)/);
    const body=await r.text();
    for(const value of [signed,h.env.TELEGRAM_WEBHOOK_SECRET,access.settings.ACCESS_EMAIL,'innerHTML','localStorage'])assert.ok(!body.includes(value));
  }
  assert.equal((await handle(new Request(access.settings.WEB_ORIGIN+'/lab/check',{method:'POST'}),h.env,h.transport)).status,404);
});
test('an interrupted web delivery cannot execute again and stale work cannot commit',async t=>{
  const h=setup(t);
  let now=Math.floor(Date.now()/1000);
  const repo=new Repository(h.db,()=>now);
  const first=await repo.claimWeb('51','web:lost',12,90);assert.equal(first.kind,'work');
  now+=121;
  assert.equal((await repo.claimWeb('51','web:lost',12,90)).kind,'duplicate');
  const next=await repo.claim('51',12);assert.equal(next.kind,'work');
  await assert.rejects(repo.stage(first.lease,'',{writes:[h.db.prepare("INSERT INTO inference_consent(owner) VALUES('51')")]}));
  assert.equal(h.raw.prepare('SELECT count(*) n FROM inference_consent').get()!.n,0);
});
test('web admission fences expired Telegram writes even with an earlier caller clock',async t=>{
  const h=setup(t),now=Math.floor(Date.now()/1000);
  const old=new Repository(h.db,()=>now-121);
  const prior=await old.claim('51',72);assert.equal(prior.kind,'work');
  assert.equal((await h.post('tasks')).status,200);
  await assert.rejects(old.stage(prior.lease,'late',{writes:[h.db.prepare("INSERT INTO inference_consent(owner) VALUES('51')")]}));
  assert.equal(h.raw.prepare('SELECT count(*) n FROM inference_consent').get()!.n,0);
});
