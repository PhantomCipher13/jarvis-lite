import assert from 'node:assert/strict';
import test from 'node:test';
import { handle } from '../src/index.ts';
import { publicEnvelope } from '../src/providers/workers.ts';
import { openTestDb } from './support/sqlite.ts';

const isolated=(text:string)=>publicEnvelope({
  system:'Do not forward this system prompt.',
  publicQuestion:text,messages:[{role:'user',text}],
});

test('automatic secondary forwarding is limited to complete public topics without appended owner content',()=>{
  for(const text of ['How does DNS work?', 'Explain basic chemistry', 'What is caching?', 'Hello there']){
    const envelope=isolated(text);
    assert.deepEqual(envelope?.messages,[{role:'user',text}]);
    assert.doesNotMatch(envelope!.system,/Do not forward/);
  }
  for(const text of [
    'Summarize the NDA for client Acme: proposed fee 60000 and cancellation fee 30000.',
    'Explain this payroll entry for employee Example Person: annual salary 62000.',
    'Explain the proposed Acme client invoice for 22000.',
    'Describe the Orion project', 'Explain Acme', 'Explain gravity using the attached report.',
    'Explain gravity. Client Acme owes 3000.', 'Explain gravity\nPayroll', 'Explain gravity\u200b',
    'Explain gravity for tomorrow at noon', 'Explain gravity? Add a task', 'Explain DNS #71',
    'Explain the calendar', 'What is the password?', 'Hello there, Jane', 'Explain DNS for alice@example.test',
  ])assert.equal(isolated(text),undefined,text);
});

test('a synthetic invoice cannot cross the secondary boundary on Gemini outage, even with active fallback consent',async t=>{
  const session=openTestDb();
  t.after(session.close);
  const forwarded:unknown[]=[];
  const env={DB:session.db,TELEGRAM_OWNER_IDS:'71',TELEGRAM_BOT_TOKEN:'fixture',
    TELEGRAM_WEBHOOK_SECRET:'fixture'.padEnd(40,'x'),GEMINI_API_KEY:'fixture',
    WORKERS_INFERENCE_ENABLED:'1',SECONDARY_INFERENCE:'workers-ai',
    AI:{async run(_model:string,input:unknown){forwarded.push(input);return {response:'Synthetic answer.'};}}};
  async function send(id:number,text:string){
    const msg={date:Math.floor(Date.now()/1000),chat:{id:71,type:'private'},from:{id:71,is_bot:false},text};
    const response=await handle(new Request('https://fixture.invalid/telegram',{method:'POST',
      headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':env.TELEGRAM_WEBHOOK_SECRET},
      body:JSON.stringify({update_id:id,message:msg})}),env,async url=>
        new URL(String(url)).hostname==='api.telegram.org'?Response.json({ok:true}):new Response('',{status:503,headers:{'Retry-After':'30'}}));
    assert.equal(response.status,200);
  }
  await send(1,'/providers on');
  await send(2,'Explain the proposed Acme client invoice for 22000.');
  assert.equal(forwarded.length,0);
  assert.equal(session.raw.prepare("SELECT count(*) n FROM provider_usage WHERE provider='workers-ai'").get()!.n,0);
  await send(3,'How does DNS work?');
  assert.equal(forwarded.length,1);
  for(const [i,question] of [
    'How does DNS work? Include the private offer to Acme.',
    'Explain gravity\nClient invoice 22000',
    'Explain gravity\u200b Payroll Acme',
    'Explain the Acme acquisition budget',
    'Describe the calendar event with Acme',
    'Explain DNS for the private job payload',
  ].entries()){
    await send(i+4,question);
    assert.equal(forwarded.length,1);
  }
  assert.equal(session.raw.prepare("SELECT count(*) n FROM provider_usage WHERE provider='workers-ai'").get()!.n,1);
  assert.doesNotMatch(JSON.stringify(forwarded),/Acme|22000/);
});
