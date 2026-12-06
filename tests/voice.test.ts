import assert from 'node:assert/strict';
import test,{type TestContext} from 'node:test';
import { handle } from '../src/index.ts';
import { validateOpus, voiceNote } from '../src/voice/audio.ts';
import { spokenSummary } from '../src/voice/worker.ts';
import { openTestDb } from './support/sqlite.ts';
import type { Env } from '../src/config/env.ts';

function page(sequence:number,flags:number,granule:number,payload:Uint8Array){
  const bytes=new Uint8Array(28+payload.length),v=new DataView(bytes.buffer);
  bytes.set([79,103,103,83,0,flags]);v.setBigInt64(6,BigInt(granule),true);v.setUint32(18,sequence,true);
  bytes[26]=1;bytes[27]=payload.length;bytes.set(payload,28);return bytes;
}
const head=new Uint8Array(19);head.set(new TextEncoder().encode('OpusHead'));head.set([1,1],8);
const audio=new Uint8Array([...page(0,2,0,head),...page(1,4,48000,new Uint8Array([1]))]);
const note={file_id:'test123',mime_type:'audio/ogg',duration:1,file_size:audio.length};
function harness(t:TestContext){
  const store=openTestDb();t.after(store.close);
  const log:string[]=[],spoken:string[]=[],replies:string[]=[];
  const state={text:'create a task Draft demo',failTts:false,failStt:false,failText:false};
  const env:Env={DB:store.db,VOICE_ENABLED:'1',TELEGRAM_WEBHOOK_SECRET:'synthetic'.repeat(5),TELEGRAM_OWNER_IDS:'71',TELEGRAM_BOT_TOKEN:'synthetic',
    AI:{async run(model,input){log.push(model);if(model.includes('whisper')){if(state.failStt)throw Error();return {text:state.text};}
      spoken.push(String(input.text));if(state.failTts)throw Error();return new Response('audio fixture').body;}}};
  const transport:typeof fetch=async(input,init)=>{
    const path=new URL(String(input)).pathname.split('/').pop()!;log.push(path);
    if(path==='getFile')return Response.json({ok:true,result:{...note,file_path:'voice/fixture.oga'}});
    if(path==='fixture.oga')return new Response(audio);
    if(path==='sendMessage'){if(state.failText)return new Response(null,{status:503});replies.push(JSON.parse(String(init?.body)).text);}
    return Response.json({ok:true});
  };
  const send=(id:number,content:object,owner=71)=>handle(new Request('https://fixture.invalid/telegram',{method:'POST',
    headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':'synthetic'.repeat(5)},
    body:JSON.stringify({update_id:id,message:{from:{id:owner,is_bot:false},chat:{id:owner,type:'private'},date:Math.floor(Date.now()/1000),...content}})}),env,transport);
  return {...store,state,env,log,spoken,replies,send};
}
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
  assert.equal(spokenSummary('42').full,true);assert.equal(spokenSummary('See https://example.org').full,false);
  h.state.failStt=true;await h.send(4,{voice:note});assert.match(h.replies.at(-1)!,/transcription unavailable/);
  h.raw.prepare("INSERT INTO voice_attempts(owner,update_id,kind,units) VALUES('other',100,'speak',2500)").run();
  const before=h.log.filter(x=>x==='getFile').length;await h.send(5,{voice:note});
  await h.send(6,{text:'/voice off'});await h.send(7,{voice:note});assert.equal(h.log.filter(x=>x==='getFile').length,before);
  await h.send(8,{text:'/tasks'});assert.ok(h.replies.at(-1));
});
