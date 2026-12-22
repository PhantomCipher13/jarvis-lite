import assert from 'node:assert/strict';
import test,{type TestContext} from 'node:test';
import { seal } from '../src/calendar/secrets.ts';
import { policy,validStep } from '../src/agent/tools.ts';
import { handle } from '../src/index.ts';
import { validateOpus, voiceNote } from '../src/voice/audio.ts';
import { spokenSummary,transcribe,voiceFailure } from '../src/voice/worker.ts';
import { Repository } from '../src/memory/repository.ts';
import { openTestDb } from './support/sqlite.ts';
import type { Env } from '../src/config/env.ts';

function page(sequence:number,flags:number,granule:number,payload:Uint8Array){
  const bytes=new Uint8Array(28+payload.length),v=new DataView(bytes.buffer);
  bytes.set([79,103,103,83,0,flags]);v.setBigInt64(6,BigInt(granule),true);v.setUint32(18,sequence,true);
  bytes[26]=1;bytes[27]=payload.length;bytes.set(payload,28);return bytes;
}
const head=new Uint8Array(19);head.set(new TextEncoder().encode('OpusHead'));head.set([1,1],8);
const tags=new Uint8Array(16);tags.set(new TextEncoder().encode('OpusTags'));
const frames=Array.from({length:50},(_,i)=>page(2+i,i===49?4:0,(i+1)*960,new Uint8Array([0xf8,0xff,0xfe])));
const audio=new Uint8Array([...page(0,2,0,head),...page(1,0,0,tags),...frames.flatMap(frame=>[...frame])]);
const note={file_id:'test123',mime_type:'audio/ogg',duration:1,file_size:audio.length};
function harness(t:TestContext){
  const store=openTestDb();t.after(store.close);
  const log:string[]=[],spoken:string[]=[],replies:string[]=[];
  const state={text:'create a task Draft demo',failTts:false,failStt:false,failText:false,
    metadata:{...note,file_path:'voice/fixture.oga'} as Record<string,unknown>,file:audio,failLookup:false,failDownload:false};
  const env:Env={DB:store.db,VOICE_ENABLED:'1',TELEGRAM_WEBHOOK_SECRET:'synthetic'.repeat(5),TELEGRAM_OWNER_IDS:'71',TELEGRAM_BOT_TOKEN:'synthetic',
    AI:{async run(model,input){log.push(model);if(model.includes('whisper')){if(state.failStt)throw Error();return {text:state.text};}
      spoken.push(String(input.text));if(state.failTts)throw Error();return new Response('audio fixture').body;}}};
  const transport:typeof fetch=async(input,init)=>{
    const path=new URL(String(input)).pathname.split('/').pop()!;log.push(path);
    if(new URL(String(input)).hostname==='generativelanguage.googleapis.com'){
      const body=JSON.parse(String(init?.body));assert.equal(body.contents.length,1);assert.equal(body.contents[0].parts[0].text,'Why does bread rise?');
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'Yeast releases gas that expands the dough.'}]}}]});
    }
    if(path==='freeBusy')return Response.json({calendars:{primary:{busy:[{start:'2031-04-01T12:30:00Z',end:'2031-04-01T13:00:00Z'}]}}});
    if(path==='getFile'){
      if(state.failLookup)throw Error('private-transport-fixture');
      return Response.json({ok:true,result:state.metadata});
    }
    if(path==='fixture.oga'){
      if(state.failDownload)throw Error('private-download-fixture');
      return new Response(state.file);
    }
    if(path==='sendMessage'){if(state.failText)return new Response(null,{status:503});replies.push(JSON.parse(String(init?.body)).text);}
    return Response.json({ok:true});
  };
  const send=(id:number,content:object,owner=71)=>handle(new Request('https://fixture.invalid/telegram',{method:'POST',
    headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':'synthetic'.repeat(5)},
    body:JSON.stringify({update_id:id,message:{from:{id:owner,is_bot:false},chat:{id:owner,type:'private'},date:Math.floor(Date.now()/1000),...content}})}),env,transport);
  return {...store,state,env,log,spoken,replies,send};
}
test('spoken evening request uses the authorized primary calendar, prioritizes existing tasks and stages one plan without Gemini',async t=>{
  const h=harness(t);Object.assign(h.env,{CALENDAR_ENABLED:'1',GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture',
    CALENDAR_REDIRECT_URI:'https://fixture.invalid/calendar/callback',CALENDAR_ENCRYPTION_KEY:btoa('a'.repeat(32))});
  const key=h.env.CALENDAR_ENCRYPTION_KEY!;
  h.raw.prepare('INSERT INTO calendar_grants VALUES(?,?,?,unixepoch()+1200)').run('71',await seal(key,'71:refresh','fixture-refresh'),await seal(key,'71:access','fixture-access'));
  h.raw.exec("INSERT INTO executive_tasks(owner,id,title,status,priority,minutes,created,updated) VALUES ('71',1,'Client website','open','normal',30,1,1),('71',2,'Academic assignment','open','normal',40,1,1)");
  await h.send(1,{text:'/voice both'});h.state.text='Check my availability, prioritize the client website and academic assignment, and prepare an evening plan for 2031-04-01 18:00 to 20:00.';
  assert.equal((await h.send(2,{voice:note})).status,200);const reply=h.replies.at(-1)!;
  assert.match(reply,/Requested tasks matched: #1, #2/);assert.match(reply,/18:00–18:30 Calendar busy/);assert.match(reply,/Suggested 18:30–19:00 #1/);
  assert.match(h.spoken.at(-1)!,/2 suggested task blocks/);assert.ok(!h.spoken.at(-1)!.includes('website'));
  await h.send(2,{voice:note});assert.equal(h.log.filter(x=>x==='freeBusy').length,1);assert.equal(h.spoken.length,1);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM calendar_usage').get()!.n,1);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM provider_usage').get()!.n,0);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM day_plans').get()!.n,1);
  assert.equal(policy({tool:'calendar.availability',input:'2031-04-01'},true,true),'denied');
  assert.equal(validStep({tool:'voice.transcribe',input:'owner-note'}),false);
});
test('Telegram file alias requires matching stable identity and exact downloaded size',async t=>{
  const h=harness(t);await h.send(1,{text:'/voice both'});
  h.state.text='list my open tasks';
  const voice={...note,file_unique_id:'stable_1'};
  Object.assign(h.state.metadata,{file_id:'new_valid_alias',file_unique_id:'stable_1'});
  await h.send(2,{voice});assert.equal(h.replies.at(-1),'No matching tasks.');
  delete h.state.metadata.file_size;
  await h.send(3,{voice});assert.equal(h.replies.at(-1),'No matching tasks.');
  h.state.metadata.file_unique_id='other';
  await h.send(4,{voice});assert.match(h.replies.at(-1)!,/V-ID/);
  await h.send(5,{voice:note});assert.match(h.replies.at(-1)!,/V-ID/);
  Object.assign(h.state.metadata,{file_unique_id:'stable_1',file_size:audio.length+1});
  await h.send(6,{voice});assert.match(h.replies.at(-1)!,/V-SIZE/);
  Object.assign(h.state.metadata,{file_size:audio.length,file_path:'voice/../fixture.oga'});
  await h.send(7,{voice});assert.match(h.replies.at(-1)!,/V-PATH/);
  assert.equal(h.log.filter(x=>x==='fixture.oga').length,2);
  assert.equal(h.log.filter(x=>x.includes('whisper')).length,2);
});
test('voice failures identify the stage privately, suppress replay and keep independent notes distinct',async t=>{
  const h=harness(t);await h.send(1,{text:'/voice both'});
  for(const [i,code] of ['GET','DOWNLOAD','READ','OGG','OPUS','TIME','AI','TEXT'].entries()){
    h.state.failLookup=code==='GET';h.state.failDownload=code==='DOWNLOAD';
    h.state.file=audio.slice(code==='READ'?1:0);
    if(code==='OGG')h.state.file[0]=0;
    if(code==='OPUS')h.state.file[28]=0;
    if(code==='TIME')new DataView(h.state.file.buffer).setBigInt64(audio.length-31+6,9999999n,true);
    h.state.failStt=code==='AI';h.state.text='';
    const before=h.replies.length;
    for(let j=0;j<2;j++)assert.equal((await h.send(2+i,{voice:note})).status,200);
    assert.equal(h.replies.length,before+1);
    assert.ok(h.replies.at(-1)!.includes('[V-'+code+']'));
    assert.doesNotMatch(h.replies.at(-1)!,/private-|fixture|test123|telegram\.org/i);
  }
  assert.equal(h.log.filter(x=>x.includes('whisper')).length,2);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM voice_attempts').get()!.n,8);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM provider_usage').get()!.n,0);
  assert.deepEqual(h.spoken,[]);
});
test('expired voice deadline never starts a lookup or spends a reservation',async t=>{
  const h=harness(t);await h.send(1,{text:'/voice both'});
  const claim=await new Repository(h.db).claim('71',2);
  assert.equal(claim.kind,'work');
  let calls=0;
  await assert.rejects(transcribe(h.env,claim.lease,voiceNote(note)!,async()=>{calls++;throw Error();},Date.now()-1),
    e=>voiceFailure(e).includes('[V-DEADLINE]'));
  assert.equal(calls,0);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM voice_attempts').get()!.n,0);
});
test('English task query delivers text and audio once, then preserves text on synthesis failure',async t=>{
  const h=harness(t);
  await h.send(1,{text:'/voice both'});
  h.state.text='list my open tasks';
  const start=h.replies.length;
  for(const id of [2,2])assert.equal((await h.send(id,{voice:note})).status,200);
  assert.deepEqual(h.replies.slice(start),['No matching tasks.']);
  assert.equal(h.log.filter(item=>item==='sendVoice').length,1);
  assert.equal(h.log.filter(item=>item.includes('whisper')).length,1);
  h.state.failTts=true;
  await h.send(3,{voice:note});
  assert.equal(h.log.filter(item=>item==='sendVoice').length,1);
  assert.equal(h.replies.at(-1),'No matching tasks.');
  assert.equal(h.replies.length,start+2);
});
test('explicit public spoken answer uses only its question and falls back to the same staged answer',async t=>{
  const h=harness(t);h.env.GEMINI_API_KEY='fixture';await h.send(1,{text:'/voice spoken'});
  await h.send(2,{text:'/remember note Private fixture note'});await h.send(3,{text:'/context on'});
  h.state.text='Public voice question: Why does bread rise?';h.state.failTts=true;h.state.failText=true;
  assert.equal((await h.send(4,{voice:note})).status,503);h.state.failText=false;
  assert.equal((await h.send(4,{voice:note})).status,200);assert.equal(h.replies.at(-1),'Yeast releases gas that expands the dough.');
  assert.equal(h.spoken.at(-1),h.replies.at(-1));assert.equal(h.raw.prepare("SELECT count(*) n FROM provider_usage WHERE kind='model'").get()!.n,1);
});
test('Whisper sentence punctuation keeps public voice isolated from opted-in history across replay',async t=>{
  const h=harness(t);h.env.GEMINI_API_KEY='fixture';
  await h.send(1,{text:'/voice both'});await h.send(2,{text:'/context on'});
  h.raw.exec("INSERT INTO turns VALUES('71',99,'synthetic prior','synthetic answer',unixepoch())");
  h.state.text='Public voice question. Why does bread rise?';
  const start=h.replies.length;
  for(const id of [3,3])assert.equal((await h.send(id,{voice:note})).status,200);
  assert.deepEqual(h.replies.slice(start),['Yeast releases gas that expands the dough.']);
  assert.deepEqual(h.spoken,['Yeast releases gas that expands the dough.']);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM turns').get()!.n,1);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM provider_usage').get()!.n,1);
});
test('ambiguous public voice prefix requests clarification without normal chat processing',async t=>{
  const h=harness(t);h.env.GEMINI_API_KEY='fixture';await h.send(1,{text:'/voice both'});
  h.state.text='Public voice question.';
  await h.send(2,{voice:note});
  assert.match(h.replies.at(-1)!,/standalone public question/i);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM provider_usage').get()!.n,0);
});
test('public voice with only separators or a spoken command cannot invoke chat or tools',async t=>{
  const h=harness(t);h.env.GEMINI_API_KEY='fixture';await h.send(1,{text:'/voice both'});
  let id=2;
  for(const suffix of ['...', '?!', '…', ': /proactive stop']){
    h.state.text='Public voice question'+suffix;
    await h.send(id++,{voice:note});
    assert.match(h.replies.at(-1)!,/standalone public question/i);
  }
  assert.equal(h.raw.prepare('SELECT count(*) n FROM provider_usage').get()!.n,0);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM notification_settings').get()!.n,0);
});
test('public voice rejects confidential examples without including prior turns or speaking the input',async t=>{
  const h=harness(t);h.env.GEMINI_API_KEY='fixture';
  await h.send(1,{text:'/voice both'});await h.send(2,{text:'/context on'});
  h.raw.exec("INSERT INTO turns VALUES('71',99,'synthetic prior','synthetic answer',unixepoch())");
  let id=3;
  for(const input of ['My confidential contract', 'Email person@example.test', 'Use my calendar']){
    h.state.text='Public voice question. '+input;
    await h.send(id,{voice:note});await h.send(id++,{voice:note});
    assert.match(h.replies.at(-1)!,/public spoken answer unavailable/i);
  }
  assert.deepEqual(h.spoken,Array(3).fill('Your written reply is ready in Telegram.'));
  assert.equal(h.raw.prepare('SELECT count(*) n FROM provider_usage').get()!.n,0);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM turns').get()!.n,1);
});
test('voice-only short response preserves written fallback after failed synthesis',async t=>{
  const h=harness(t);await h.send(1,{text:'/voice spoken'});h.state.text='list my open tasks';
  let n=h.replies.length;await h.send(2,{voice:note});assert.equal(h.replies.length,n);assert.equal(h.spoken.at(-1),'No matching tasks.');
  h.state.failTts=true;await h.send(3,{voice:note});assert.equal(h.replies.length,n+1);assert.equal(h.replies.at(-1),'No matching tasks.');
});
test('voice gates owner, operator opt-in, valid metadata and bounded Ogg framing before inference',async t=>{
  const h=harness(t);await h.send(1,{voice:note},72);assert.deepEqual(h.log,[]);
  await h.send(1,{voice:note});assert.ok(!h.log.includes('getFile'));
  await h.send(2,{text:'/voice both'});await h.send(3,{voice:{...note,duration:100}});assert.ok(!h.log.includes('getFile'));
  assert.throws(()=>validateOpus(audio.slice(3),voiceNote(note)!));
  assert.throws(()=>validateOpus(new Uint8Array(audio.length),voiceNote(note)!));
  delete h.env.VOICE_ENABLED;await h.send(4,{voice:note});assert.ok(!h.log.includes('getFile'));
});
test('voice task proposes an approval-gated job once; failed synthesis and text retry do not repeat the job or inference',async t=>{
  const h=harness(t);await h.send(1,{text:'/voice both'});h.state.failTts=true;h.state.failText=true;
  assert.equal((await h.send(2,{voice:note})).status,503);h.state.failText=false;
  assert.equal((await h.send(2,{voice:note})).status,200);await h.send(2,{voice:note});
  assert.match(h.replies.at(-1)!,/job #.*proposed/);assert.equal(h.log.filter(v=>v.includes('whisper')).length,1);
  assert.equal(h.spoken.length,1);assert.equal(h.raw.prepare('SELECT count(*) n FROM executive_jobs').get()!.n,1);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM executive_tasks').get()!.n,0);
  h.state.text='/approve 2 dummy';await h.send(3,{voice:note});assert.match(h.replies.at(-1)!,/type slash commands/);
});
test('speech quota, transcription failures, revocation and restricted owner output preserve written interaction',async t=>{
  const h=harness(t);await h.send(1,{text:'/voice spoken'});await h.send(2,{text:'/remember note Secret fixture detail'});
  const id=h.raw.prepare('SELECT id FROM memories').get()!.id;
  h.raw.prepare('UPDATE memories SET restricted=1').run();h.state.text='show memory '+id;
  await h.send(3,{voice:note});assert.match(h.replies.at(-1)!,/Secret fixture detail/);
  assert.ok(!JSON.stringify(h.spoken).includes('Secret fixture detail'));
  assert.equal(spokenSummary('42','calculate 6 × 7').full,false);assert.equal(spokenSummary('See https://example.org').full,false);
  h.state.failStt=true;await h.send(4,{voice:note});assert.match(h.replies.at(-1)!,/transcription unavailable/);
  h.raw.prepare("INSERT INTO voice_attempts(owner,update_id,kind,units) VALUES('other',100,'speak',2500)").run();
  const before=h.log.filter(x=>x==='getFile').length;await h.send(5,{voice:note});
  await h.send(6,{text:'/voice off'});await h.send(7,{voice:note});assert.equal(h.log.filter(x=>x==='getFile').length,before);
  await h.send(8,{text:'/tasks'});assert.ok(h.replies.at(-1));
});
