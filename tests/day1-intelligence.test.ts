import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/index.ts';
import { selectGuidance } from '../src/intelligence/library.ts';
import { route } from '../src/intelligence/routing.ts';
import { assignment } from '../src/intelligence/assignment.ts';
import { isolatedScenario } from '../src/intelligence/orchestrator.ts';
import { Execution } from '../src/intelligence/runtime.ts';
import { openTestDb } from './support/sqlite.ts';

test('authenticated hypothetical advice isolates saved profile and history while ordinary owner recall honors revocation',async t=>{
  const store=openTestDb();t.after(store.close);
  const env={DB:store.db,TELEGRAM_OWNER_IDS:'19',TELEGRAM_WEBHOOK_SECRET:'fixture'.padEnd(40,'x'),TELEGRAM_BOT_TOKEN:'fixture',GEMINI_API_KEY:'fixture'};
  store.raw.exec("INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,confirmed,restricted,share_provider,profile_field) VALUES('19',16,'note','Quartz workshop',unixepoch(),unixepoch(),'owner',1,0,'gemini','business')");
  const requests:string[]=[];let seq=0,reply='';
  async function send(text:string){
    const r=await handle(new Request('https://test.invalid/telegram',{method:'POST',headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':env.TELEGRAM_WEBHOOK_SECRET},
      body:JSON.stringify({update_id:++seq,message:{date:Math.floor(Date.now()/1000),chat:{id:19,type:'private'},from:{id:19,is_bot:false},text}})}),env,async (url,init)=>{
      const body=JSON.parse(String(init?.body));
      if(new URL(String(url)).hostname==='api.telegram.org'){reply=body.text;return Response.json({ok:true});}
      assert.equal(new URL(String(url)).hostname,'generativelanguage.googleapis.com');
      requests.push(JSON.stringify(body.contents));
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'A short answer.'}]}}]});
    });
    assert.equal(r.status,200);
    return reply;
  }
  await send('/context on');
  await send('Hello from LanternTown');
  await send('What do you know about my business?');
  assert.match(requests.at(-1)!,/Quartz workshop/);
  assert.match(requests.at(-1)!,/LanternTown/);
  const start=requests.length;
  await send('In this hypothetical case, should my business sign a binding contract? Give a critical review.');
  assert.equal(requests.length-start,2);
  for(const request of requests.slice(start))assert.doesNotMatch(request,/LanternTown|Quartz workshop/);
  await send('/unshare 16');
  assert.match(await send('What do you know about my business?'),/without an eligible/);
  assert.equal(requests.length-start,2);
});

test('a continued section keeps the isolation of an earlier fictional premise',async()=>{
  assert.equal(isolatedScenario('Please use only the facts below.'),true);
  assert.equal(isolatedScenario('For this exercise, assume a workshop has four hours.'),true);
  assert.equal(isolatedScenario('Describe my workshop and my background.'),false);
  const input='1. Analyse a fictional studio. 2. Compare options for my business.';
  let reads=0;
  const result=await assignment(input,{history:async()=>{reads++;return [];},relevant:async()=>{reads++;return [];},
    profile:async()=>{reads++;return {records:[],status:'Empty'};},ai:{generateResponse:async()=> '2. Compare scope and cost.'}},
    new Execution(),{digest:'fixture',ids:[2]});
  assert.equal(reads,0);
  assert.deepEqual(result.remaining,[]);
});

test('explanations and editing requests do not force a quiz or a practice task',()=>{
  for(const input of ['Explain database indexes','Teach me how to study for an exam without practice questions.']){
    const guidance=selectGuidance(input,route(input).mode,'standard');
    assert.doesNotMatch([guidance.specialist,...guidance.knowledge].join(' '),/and a practice question|ask the learner to solve/i);
  }
  assert.notEqual(route('Revise the business proposal for a new client.').mode,'learning');
  assert.equal(route('Quiz me on indexing').mode,'learning');
});
