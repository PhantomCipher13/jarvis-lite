import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/index.ts';
import { numberedChunks } from '../src/telegram/messages.ts';
import { synthesize } from '../src/research/synthesis.ts';
import { Execution } from '../src/intelligence/runtime.ts';
import { arithmetic } from '../src/intelligence/assignment.ts';
import { openTestDb } from './support/sqlite.ts';

const quote='The Free plan includes 10 requests per day.';
const url='https://docs.example.org/limits';
const valid = JSON.stringify({claims:[{source:1,answer:'The Free plan includes 10 requests per day.',quote}]});
function setup(t:TestContext, overrides={}) {
  const db = openTestDb();
  t.after(db.close);
  const secret = 'fixture'.padEnd(40,'x');
  const env = {DB:db.db,TELEGRAM_WEBHOOK_SECRET:secret,TELEGRAM_BOT_TOKEN:'test',
    TELEGRAM_OWNER_IDS:'19,20',GEMINI_API_KEY:'test',TAVILY_API_KEY:'test',...overrides};
  const requests: any[] = [], searches:string[] = [], replies:string[] = [];
  const answer = {text:'1. Compare two pilots.\n2. Allocate time.\n3. Test willingness to pay.',reason:'STOP'};
  let sequence=0;
  async function send(text:string, opts:{owner?:number;reply?:string;id?:number}={}) {
    const id=opts.owner??19;
    const message={chat:{id,type:'private'},from:{id,is_bot:false},date:Math.floor(Date.now()/1000),text};
    const result=await handle(new Request('https://test.invalid/telegram',{method:'POST',
      headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':secret},
      body:JSON.stringify({update_id:opts.id??++sequence,message:{...message,reply_to_message:opts.reply?{...message,text:opts.reply}:undefined}})}),env,async (input,init)=>{
      const host=new URL(String(input)).hostname;
      const body=JSON.parse(String(init?.body));
      if(host==='api.telegram.org') {replies.push(body.text);return Response.json({ok:true});}
      if(host==='api.tavily.com') {searches.push(body.query);return Response.json({results:[{title:'Free plan quotas',url,content:quote}]});}
      assert.equal(host,'generativelanguage.googleapis.com');
      requests.push(body);
      const s=body.systemInstruction.parts[0].text;
      return Response.json({candidates:[{finishReason:answer.reason,content:{parts:[{text:s.includes('supplied evidence')?valid:answer.text}]}}]});
    });
    assert.equal(result.status,200);
    return replies.at(-1) ?? '';
  }
  return {db:db.raw,send,requests,searches,replies,answer};
}

test('capabilities distinguish missing adapters, owner policy and configuration without provider I/O',async t=>{
  const h=setup(t,{GEMINI_API_KEY:'',TAVILY_API_KEY:''});
  const result=await h.send('/capabilities');
  assert.match(result,/0.2.1/); assert.match(result,/D1 memory/); assert.match(result,/search unavailable/);
  assert.match(result,/conversation disabled/); assert.equal(h.requests.length+h.searches.length,0);
  await h.send('/context on'); assert.match(await h.send('What can you do?'),/conversation enabled/);
});

test('synthetic multipart request searches the public section and batches advisory sections within three calls',async t=>{
  const h=setup(t);
  const result=await h.send('1. Compare my shop ideas. 2. Allocate time. 3. Evaluate demand. 4. What are current Cloudflare Workers quotas?');
  assert.equal(h.searches.length,1); assert.doesNotMatch(h.searches[0],/shop|time|demand/);
  assert.equal(h.requests.length,2);assert.doesNotMatch(JSON.stringify(h.requests[0]),/shop ideas/);
  assert.match(result,/search succeeded · sources 1 · synthesized/);assert.match(result,/10 requests per day/);
  assert.match(result,/https:\/\/docs.example.org/);assert.doesNotMatch(result,/Unfinished/);
});

test('invalid citations, fabricated figures, conflicting scales and unlinked quotes produce labelled fallback',async()=>{
  const report='Web excerpts retrieved 2026-11-27 UTC\n\n[1] Limits\n“'+quote+'”\n'+url;
  for(const claim of [{source:9,answer:'10 requests',quote},{source:1,answer:'12 requests',quote},
    {source:1,answer:'10 billion requests',quote},{source:1,answer:'10 requests',quote:'fabricated evidence'}]){
    const out=await synthesize('limits',report,{generateResponse:async()=>JSON.stringify({claims:[claim]})},new Execution());
    assert.match(out,/^Source excerpts only/);assert.match(out,/docs.example.org/);
  }
  assert.match(await synthesize('limits',report,undefined,new Execution()),/Gemini unavailable/);
});

test('a search budget of one call delivers evidence even when synthesis cannot run',async t=>{
  const h=setup(t,{MAX_EXTERNAL_CALLS_PER_UPDATE:'1'});
  const answer=await h.send('/trace What are the current Cloudflare Workers quotas?');
  assert.match(answer,/Source excerpts only/);assert.match(answer,/budget reached/);
  assert.equal(h.requests.length,0); assert.equal(h.searches.length,1);
});

test('a completed critical review and attached authorized record appear in the server trace',async t=>{
  const h=setup(t);
  await h.send('/remember goal Protect my income');await h.send('/share 1 gemini');
  const answer=await h.send('/trace Should I quit my job to focus on my agency?');
  assert.match(answer,/critical review completed/);assert.match(answer,/attached records 1/);
  assert.match(h.requests.at(-1).systemInstruction.parts[0].text,/Never diagnose motivation/);
});

test('model output cap preserves the partial answer and resumes only unfinished sections',async t=>{
  const h=setup(t);
  h.answer.reason='MAX_TOKENS';h.answer.text='1. Finished.\n2. Incomplete';
  const original='1. Compare a kiosk. 2. Evaluate ongoing cost. 3. Suggest a measurable outcome.';
  assert.match(await h.send('/plan '+original,{id:91}),/Unfinished sections: 2, 3/);
  const old=h.requests.length; await h.send('/plan '+original,{id:91});assert.equal(h.requests.length,old);
  h.answer.reason='STOP';h.answer.text='2. Request a quote.';
  assert.match(await h.send('/continue'),/Unfinished sections: 3/);
  h.answer.text='3. Count repeat visitors.';assert.doesNotMatch(await h.send('/continue'),/Unfinished/);
  assert.match(await h.send('/continue'),/No pending/);
});

test('context-off continuation stores only a fingerprint and positions and checks owner and replied text',async t=>{
  const h=setup(t);const input='1. Compare a kiosk. 2. Estimate time. 3. Test demand. 4. Recommend a pilot.';
  await h.send(input);const row=h.db.prepare('SELECT payload FROM pending_plans').get()!;
  assert.doesNotMatch(String(row.payload),/kiosk|pilot/);assert.match(await h.send('/continue',{owner:20}),/No pending/);
  assert.match(await h.send('/continue',{reply:'other request'}),/Reply to your original/);
  const n=h.requests.length; await h.send('/continue',{reply:input});assert.equal(h.requests.length,n+1);
});

test('retention narrowing removes older turns, leaves opt-in explicit and clears resumable work',async t=>{
  const h=setup(t);
  await h.send('/context days 2');assert.match(await h.send('/context status'),/off.*2 day/);
  await h.send('/context on');await h.send('Hello');
  h.db.prepare('UPDATE turns SET created_at=created_at-86401').run();
  await h.send('/context days 1');assert.equal(h.db.prepare('SELECT count(*) n FROM turns').get()!.n,0);
  await h.send('/plan 1. Compare pilots. 2. Estimate effort. 3. Test demand. 4. Select a pilot.');
  await h.send('/context off'); assert.equal(h.db.prepare('SELECT count(*) n FROM pending_plans').get()!.n,0);
});

test('numbers survive splitting, surrogate pairs and paragraph boundaries are preserved',()=>{
  const text='a'.repeat(2400)+'\n\n'+('🌱'.repeat(2000))+'\n\n[1] '+url;
  const parts=numberedChunks(text);
  assert.ok(parts.every((p,i)=>p.startsWith('['+(i+1)+'/'+parts.length+']\n')&&p.length<=4096&&p.isWellFormed()));
  assert.equal(parts.map(p=>p.replace(/^\[\d+\/\d+\]\n/,'')).join(''),text);
  assert.match(parts[0],/\n\n$/);
});

test('a private compound request creates no plan, external call or history',async t=>{
  const h=setup(t);await h.send('/context on');
  const reply=await h.send('/plan Keep this private. 1. Research the latest Workers pricing. 2. Compare plans.');
  assert.match(reply,/kept this request local/);assert.equal(h.requests.length+h.searches.length,0);
  assert.equal(h.db.prepare('SELECT count(*) n FROM pending_plans').get()!.n,0);
  assert.equal(h.db.prepare('SELECT count(*) n FROM turns').get()!.n,0);
  assert.match(arithmetic('4 projects at ₹12,000 each'),/Conditional gross sales.*48000/);
});

test('twelve parts preserve numbered work across updates and labels are derived from real calls',async t=>{
  const h=setup(t);
  const prompts=['Compare pilots','Estimate time','Test demand','Compare staffing','Review costs','Estimate demand',
    'Prioritize accessibility','Plan interviews','Select partners','Define a metric','Evaluate risk','What are the current Cloudflare Workers quotas?'];
  const original=prompts.map((s,i)=>(i+1)+'. '+s).join('\n');
  let reply=await h.send('/plan '+original);
  assert.match(reply,/Unfinished sections: 4, 5, 6, 7, 8, 9, 10, 11/);assert.equal(h.searches.length,1);
  for(const ids of [[4,5,6],[7,8,9],[10,11]]) {
    h.answer.text=ids.map(n=>n+'. Do the scoped test.').join('\n');
    reply=await h.send('/continue');
    for(const n of ids) assert.ok(h.requests.at(-1).contents.at(-1).parts[0].text.includes(prompts[n-1]));
  }
  assert.doesNotMatch(reply,/Unfinished/);
  assert.equal(h.searches.length,1);
  assert.equal(h.db.prepare('SELECT COUNT(*) n FROM pending_plans').get()!.n,0);
});

test('a blocked budget records zero attachments even when an eligible record was selected',async t=>{
  const h=setup(t,{MAX_MODEL_CALLS_PER_DAY:'0'});
  await h.send('/remember goal Grow website income');await h.send('/share 1 gemini');
  assert.match(await h.send('/trace How should I prioritize my website income goal?'),/attached records 0.*budget reached/);
  assert.equal(h.requests.length,0);
});
