import { owners,type Env } from '../config/env.ts';
import type { Lease } from '../memory/repository.ts';
import { limits } from '../intelligence/budget.ts';
import { readBytes } from '../voice/audio.ts';
import { digest,nonce,seal,unseal } from './secrets.ts';

export const SCOPE='https://www.googleapis.com/auth/calendar.freebusy';
const TOKEN='https://oauth2.googleapis.com/token';
const headers={'Content-Type':'application/x-www-form-urlencoded'};
export function configured(env:Env){
  try{
    const url=new URL(env.CALENDAR_REDIRECT_URI??'');
    return env.CALENDAR_ENABLED==='1'&&!!env.GOOGLE_CLIENT_ID&&!!env.GOOGLE_CLIENT_SECRET&&!!env.CALENDAR_ENCRYPTION_KEY&&
      url.protocol==='https:'&&url.pathname==='/calendar/callback'&&!url.username&&!url.password&&!url.search&&!url.hash;
  }catch{return false;}
}
export async function tokenRequest(env:Env,params:Record<string,string>,fetcher:typeof fetch){
  const response=await fetcher(TOKEN,{method:'POST',headers,redirect:'manual',signal:AbortSignal.timeout(4500),
    body:new URLSearchParams({...params,client_id:env.GOOGLE_CLIENT_ID!,client_secret:env.GOOGLE_CLIENT_SECRET!})});
  if(!response.ok){if(response.status===400){
    const detail=await readBytes(new Response(response.body),4096);
    if(JSON.parse(new TextDecoder().decode(detail)).error==='invalid_grant')throw new ExpiredGrant();
  }throw Error('Google token service unavailable');}
  const data=JSON.parse(new TextDecoder().decode(await readBytes(response,16384)));
  if(data.scope!==undefined&&data.scope!==SCOPE)throw Error('Unexpected grant scope');
  return data;
}
export async function shortAccess(key:string,owner:string,data:{access_token?:unknown;expires_in?:unknown}){
  const life=Number(data.expires_in);
  if(typeof data.access_token!=='string'||!data.access_token||data.access_token.length>4096||!Number.isFinite(life)||life<=60)return {box:null,until:0};
  return {box:await seal(key,owner+':access',data.access_token),until:Math.floor(Date.now()/1000)+Math.min(3600,Math.floor(life))-60};
}
export class ExpiredGrant extends Error {}
interface Session {owner:string;state:string;verifier:string;code:string}

export async function callback(request:Request,env:Env){
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Type':'text/plain; charset=utf-8','Content-Security-Policy':"default-src 'none'"};
  const deny=()=>new Response('Authorization unavailable, expired or already used.',{status:400,headers});
  if(request.method!=='GET'||!configured(env))return deny();
  const url=new URL(request.url),state=url.searchParams.get('state'),code=url.searchParams.get('code');
  if(url.origin+url.pathname!==env.CALENDAR_REDIRECT_URI||!state||!/^[-\w]{43}$/.test(state)||!code||code.length>2048)return deny();
  const hash=await digest(state);
  const row=await env.DB.prepare('SELECT owner FROM calendar_sessions WHERE state=? AND expires>unixepoch() AND proof IS NULL').bind(hash).first<{owner:string}>();
  if(!row||!owners(env.TELEGRAM_OWNER_IDS).has(row.owner))return deny();
  const proof=nonce().slice(0,16),box=await seal(env.CALENDAR_ENCRYPTION_KEY!,row.owner+':code',code);
  const write=await env.DB.prepare('UPDATE calendar_sessions SET proof=?,code=? WHERE state=? AND expires>unixepoch() AND proof IS NULL')
    .bind(await digest(proof),box,hash).run();
  if(write.meta.changes!==1)return deny();
  return new Response('Return to your private JARVIS chat. To connect the Google account you just selected, type /calendar confirm '+proof,{headers});
}

export async function calendarCommand(env:Env,lease:Lease,args:string,fetcher:typeof fetch){
  const db=env.DB,owner=lease.owner,secret=env.CALENDAR_ENCRYPTION_KEY;
  const grant=await db.prepare('SELECT envelope FROM calendar_grants WHERE owner=?').bind(owner).first<{envelope:string}>();
  async function admitTokenCall(){
    if(limits(env).operations<1||limits(env).milliseconds<1)return false;
    const result=await db.prepare(`INSERT OR IGNORE INTO calendar_usage(owner,update_id,slot) SELECT ?,?,0
      WHERE (SELECT count(*) FROM calendar_usage WHERE owner=? AND day=CURRENT_DATE)<16`).bind(owner,lease.updateId,owner).run();
    return result.meta.changes===1;
  }
  if(args==='disconnect'){
    await db.batch([db.prepare('DELETE FROM calendar_sessions WHERE owner=?').bind(owner),db.prepare('DELETE FROM calendar_grants WHERE owner=?').bind(owner)]);
    if(!grant)return {text:'Calendar disconnected locally.'};
    try{
      if(!await admitTokenCall())throw Error('Local call budget');
      const token=await unseal(secret!,owner+':refresh',grant.envelope);
      const response=await fetcher('https://oauth2.googleapis.com/revoke',{method:'POST',headers,redirect:'manual',signal:AbortSignal.timeout(4500),body:new URLSearchParams({token})});
      if(!response.ok)throw Error();
      return {text:'Calendar disconnected. Google acknowledged revocation.'};
    }catch{return {text:'Calendar disconnected locally. Google revocation was unconfirmed. Remove the app in your Google Account connections.'};}
  }
  if(!configured(env))return {text:'Calendar integration is disabled or incomplete. Manual planning is available.'};
  if(args==='connect'){
    if(grant)return {text:'Calendar already connected. Disconnect before changing accounts.'};
    const state=nonce(),verifier=nonce(),challenge=await digest(verifier);
    const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search=new URLSearchParams({response_type:'code',client_id:env.GOOGLE_CLIENT_ID!,redirect_uri:env.CALENDAR_REDIRECT_URI!,
      access_type:'offline',prompt:'consent',scope:SCOPE,state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
    return {text:'Authorize read-only availability for your primary calendar, then confirm in this private chat within 10 minutes.\n'+url.href,
      changes:{writes:[db.prepare('INSERT OR REPLACE INTO calendar_sessions(owner,state,expires,verifier) VALUES(?,?,unixepoch()+600,?)')
        .bind(owner,await digest(state),await seal(secret!,owner+':verifier',verifier))]}};
  }
  const confirm=/^confirm ([-\w]{16})$/.exec(args);
  if(confirm){
    const proof=await digest(confirm[1]);
    const row=await db.prepare('UPDATE calendar_sessions SET claimed=1 WHERE owner=? AND proof=? AND claimed=0 AND expires>unixepoch() RETURNING *')
      .bind(owner,proof).first<Session>();
    if(!row)return {text:'Confirmation expired, invalid or already used. Use /calendar connect.'};
    try{
      if(!await admitTokenCall())throw Error('Local call budget');
      const data=await tokenRequest(env,{grant_type:'authorization_code',redirect_uri:env.CALENDAR_REDIRECT_URI!,
        code_verifier:await unseal(secret!,owner+':verifier',row.verifier),code:await unseal(secret!,owner+':code',row.code)},fetcher);
      if(data.scope!==SCOPE||typeof data.refresh_token!=='string'||!data.refresh_token||data.refresh_token.length>4096)throw Error();
      const box=await seal(secret!,owner+':refresh',data.refresh_token);
      const access=await shortAccess(secret!,owner,data);
      const result=await db.batch([db.prepare('INSERT OR IGNORE INTO calendar_grants(owner,envelope,access_box,access_until) SELECT owner,?,?,? FROM calendar_sessions WHERE owner=? AND state=? AND expires>unixepoch() AND claimed=1')
        .bind(box,access.box,access.until,owner,row.state),db.prepare('DELETE FROM calendar_sessions WHERE owner=? AND state=?').bind(owner,row.state)]);
      return {text:result[0].meta.changes===1?'Calendar connected for primary-calendar availability.':'Authorization changed. Use /calendar to inspect.'};
    }catch{return {text:'Calendar authorization failed. Use /calendar connect to start again.'};}
  }
  return {text:'Primary calendar: '+(grant?'connected':'disconnected')+'. Use /calendar connect or /calendar disconnect. Availability is used for requested plans and briefings. Google Testing grants can expire after seven days.'};
}
