import { policy } from '../agent/tools.ts';
import { owners } from '../config/env.ts';
import type { Env } from '../config/env.ts';
import { limits } from '../intelligence/budget.ts';
import type { Lease } from '../memory/repository.ts';
import { MAX_BYTES, readBytes, validateOpus, type VoiceNote } from './audio.ts';

export type VoiceMode='text'|'both'|'spoken';
export interface SpeechBinding {run(model:string,input:Record<string,unknown>,options?:{signal:AbortSignal}):Promise<unknown>}
export const speechReady=(env:Env)=>env.VOICE_ENABLED==='1'&&!!env.AI;
export async function preference(env:Env,owner:string){
  return (await env.DB.prepare('SELECT mode FROM voice_preferences WHERE owner=?').bind(owner).first<{mode:VoiceMode}>())?.mode;
}
export async function voiceSettings(env:Env,lease:Lease,args:string){
  if(args==='off')return {text:'Voice disabled.',changes:{writes:[env.DB.prepare('DELETE FROM voice_preferences WHERE owner=?').bind(lease.owner)]}};
  if(!speechReady(env))return {text:'Voice is unavailable until the operator verifies Workers AI eligibility and configures its binding.'};
  if(['text','both','spoken'].includes(args))return {text:'Voice enabled. Reply mode: '+args+'. Use /voice off to revoke.',changes:{writes:[
    env.DB.prepare('INSERT OR REPLACE INTO voice_preferences(owner,mode) VALUES(?,?)').bind(lease.owner,args)]}};
  const mode=await preference(env,lease.owner);
  const usage=await env.DB.prepare('SELECT count(*) AS n FROM voice_attempts WHERE owner=? AND day=CURRENT_DATE').bind(lease.owner).first<{n:number}>();
  return {text:'Voice mode: '+(mode??'off')+'. Local speech reservations today: '+usage?.n+'. Send /voice text, /voice both or /voice spoken to authorize Cloudflare transcription of your voice notes and optional synthesis of safe summaries. For a short standalone answer say “Public voice question” followed by a non-confidential question. This shares only that question with Gemini and eligible reply text with speech synthesis. Technical details and private results stay written.'};
}

async function reserve(env:Env,lease:Lease,kind:'listen'|'speak',units:number){
  const cap=limits(env).operations;
  const result=await env.DB.prepare(`INSERT OR IGNORE INTO voice_attempts(owner,update_id,kind,units)
    SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM deliveries WHERE owner=? AND update_id=? AND token=? AND lease_until>unixepoch() AND state=?)
    AND EXISTS(SELECT 1 FROM voice_preferences WHERE owner=? AND (?='listen' OR mode IN ('both','spoken')))
    AND (SELECT coalesce(sum(units),0) FROM voice_attempts WHERE day=CURRENT_DATE)+?<=2500
    AND (SELECT count(*) FROM provider_usage WHERE owner=? AND update_id=?)
      +(SELECT count(*) FROM voice_attempts WHERE owner=? AND update_id=?)
      +(SELECT count(*) FROM calendar_usage WHERE owner=? AND update_id=?)<?`)
    .bind(lease.owner,lease.updateId,kind,units,lease.owner,lease.updateId,lease.token,kind==='listen'?'work':'send',
      lease.owner,kind,units,lease.owner,lease.updateId,lease.owner,lease.updateId,lease.owner,lease.updateId,cap).run();
  return result.meta.changes===1;
}

function within<T>(operation:Promise<T>,signal:AbortSignal):Promise<T>{
  signal.throwIfAborted();
  return new Promise((resolve,reject)=>{
    const stop=()=>reject(Error('Speech deadline'));
    signal.addEventListener('abort',stop,{once:true});
    operation.then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop));
  });
}
export async function transcribe(env:Env,lease:Lease,note:VoiceNote,fetcher:typeof fetch,deadline:number){
  const scope=speechReady(env)&&await preference(env,lease.owner)?'voice-input':undefined;
  if(policy({tool:'voice.transcribe',input:'owner-note'},owners(env.TELEGRAM_OWNER_IDS).has(lease.owner),false,scope)!=='allowed')throw Error('Speech not authorized');
  const remaining=Math.min(9000,deadline-Date.now());
  if(remaining<=0||!await reserve(env,lease,'listen',Math.ceil((note.seconds+1)*47/60)))throw Error('Speech limit');
  const signal=AbortSignal.timeout(remaining);
  const api='https://api.telegram.org/';
  const meta=await fetcher(api+'bot'+env.TELEGRAM_BOT_TOKEN+'/getFile',{method:'POST',redirect:'manual',signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({file_id:note.fileId})});
  const body=JSON.parse(new TextDecoder().decode(await readBytes(meta,8192)));
  const path=body?.result?.file_path;
  if(body?.ok!==true||body.result.file_id!==note.fileId||body.result.file_size!==note.size||
    typeof path!=='string'||!/^voice\/[a-zA-Z0-9_-]+\.(oga|ogg)$/.test(path))throw Error('Invalid file');
  const file=await fetcher(api+'file/bot'+env.TELEGRAM_BOT_TOKEN+'/'+path,{signal,redirect:'manual'});
  const bytes=await readBytes(file,Math.min(note.size,MAX_BYTES));validateOpus(bytes,note);
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  const result=await within(env.AI!.run('@cf/openai/whisper-large-v3-turbo',{audio:btoa(binary),task:'transcribe',vad_filter:true},{signal}),signal);
  const transcript=(result as {text?:unknown})?.text;
  if(typeof transcript!=='string'||!transcript.trim()||transcript.length>3000)throw Error('Invalid transcript');
  return transcript.trim();
}

// Ordinary private answers use application acknowledgements or planning counts.
// Arbitrary model prose could contain private material even with no obvious identifiers.
export function spokenSummary(reply:string,request=''){
  if(/^(?:show|list) (?:me )?my (?:open )?tasks[.!?]?$/i.test(request)&&reply==='No matching tasks.')return {text:reply,full:true};
  if((reply.startsWith('Assumed evening window ')||reply.startsWith('Requested window '))&&/evening/i.test(request)){
    const count=(mark:string)=>reply.split('\n').filter(line=>line.startsWith(mark)).length;
    return {text:'Your written plan has '+count('Suggested ')+' suggested task blocks and '+count('Deferred ')+' deferrals. Please check the times in Telegram.',full:false};
  }
  return {text:'Your written reply is ready in Telegram.',full:false};
}
export async function deliverSpeech(env:Env,lease:Lease,text:string,fetcher:typeof fetch,deadline:number){
  const remaining=Math.min(7000,deadline-Date.now());
  const mode=speechReady(env)?await preference(env,lease.owner):undefined;
  const scope=mode==='both'||mode==='spoken'?'voice-output':undefined;
  if(policy({tool:'voice.synthesize',input:'safe-summary'},owners(env.TELEGRAM_OWNER_IDS).has(lease.owner),false,scope)!=='allowed')return false;
  if(remaining<=0||!await reserve(env,lease,'speak',Math.ceil(text.length*2.74)))return false;
  const signal=AbortSignal.timeout(remaining);
  try{
    const stream=await within(env.AI!.run('@cf/deepgram/aura-2-en',{text,speaker:'draco',encoding:'mp3'},{signal}),signal);
    if(!(stream instanceof ReadableStream))return false;
    const bytes=await within(readBytes(new Response(stream),192*1024),signal);
    if(!bytes.length)return false;
    const form=new FormData();form.set('chat_id',lease.owner);form.set('voice',new Blob([bytes],{type:'audio/mpeg'}),'reply.mp3');
    const sent=await fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendVoice',{method:'POST',body:form,signal,redirect:'manual'});
    return sent.ok&&JSON.parse(new TextDecoder().decode(await readBytes(sent,8192)))?.ok===true;
  }catch{return false;}
}
