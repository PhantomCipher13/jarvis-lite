import { policy } from '../agent/tools.ts';
import type { Env } from '../config/env.ts';
import { owners } from '../config/env.ts';
import type { Commitment } from '../executive/planner.ts';
import { localClock } from '../executive/common.ts';
import { readBytes } from '../voice/audio.ts';
import { configured,ExpiredGrant,shortAccess,tokenRequest } from './oauth.ts';
import { seal,unseal } from './secrets.ts';

export interface Availability {blocks:Commitment[];notice:string}
export type CalendarSource=(owner:string,day:string,zone:string)=>Promise<Availability>;
function midnight(day:string,zone:string){
  const target=Date.parse(day+'T00:00:00Z');let guess=target;
  for(let i=0;i<4;i++){
    const wall=localClock(zone,new Date(guess));
    const delta=target-Date.parse(wall.day+'T00:00:00Z')-wall.minute*60000;
    if(!delta)return guess;guess+=delta;
  }
  throw Error('Ambiguous timezone');
}
function bounds(day:string,zone:string){
  const next=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const start=midnight(day,zone),end=midnight(next,zone);
  if(end-start!==86400000)throw Error('Clock change');
  return {start,end};
}
export function intervals(raw:unknown,start:number,end:number):Commitment[]{
  if(!Array.isArray(raw)||raw.length>256)throw Error('Invalid busy intervals');
  const blocks:Commitment[]=[];
  for(const item of raw){
    if(typeof item?.start!=='string'||typeof item?.end!=='string'||![item.start,item.end].every(t=>/T.*(?:Z|[+-]\d\d:\d\d)$/.test(t)))throw Error('Missing offset');
    const from=Date.parse(item.start),to=Date.parse(item.end);
    if(!Number.isFinite(from)||!Number.isFinite(to)||from>=to)throw Error('Invalid interval');
    if(to<=start||from>=end)continue;
    blocks.push({start:Math.max(0,Math.floor((from-start)/60000)),finish:Math.min(1440,Math.ceil((to-start)/60000)),title:'Calendar busy'});
  }
  return blocks;
}
export function calendarSource(env:Env,fetcher:typeof fetch,maxCalls:number,deadline:number,updateId:import('../memory/repository.ts').Lease['updateId']):CalendarSource{
  return async(owner,day,zone)=>{
    const absent={blocks:[],notice:''};
    if(!configured(env)||!owners(env.TELEGRAM_OWNER_IDS).has(owner))return absent;
    const grant=await env.DB.prepare('SELECT envelope,access_box,access_until FROM calendar_grants WHERE owner=?').bind(owner).first<{envelope:string;access_box:string|null;access_until:number}>();
    if(!grant||policy({tool:'calendar.availability',input:day},owners(env.TELEGRAM_OWNER_IDS).has(owner),false,'primary-freebusy')!=='allowed')return absent;
    let envelope=grant.envelope;
    const current=async()=>!!await env.DB.prepare('SELECT 1 FROM calendar_grants WHERE owner=? AND envelope=?').bind(owner,envelope).first();
    const limited:typeof fetch=async(url,init)=>{
      const ms=Math.min(4500,deadline-Date.now());
      if(ms<=0||maxCalls<=0||!await current())throw Error('Read unavailable');
      const res=await env.DB.prepare(`INSERT OR IGNORE INTO calendar_usage(owner,update_id,slot) SELECT ?,?,? WHERE
        (SELECT count(*) FROM calendar_usage WHERE owner=? AND day=CURRENT_DATE)<16`).bind(owner,updateId,maxCalls--,owner).run();
      if(!res.meta.changes)throw Error('Calendar quota');
      const timeout=AbortSignal.timeout(ms);
      return fetcher(url,{...init,signal:init?.signal?AbortSignal.any([timeout,init.signal]):timeout});
    };
    try{
      const {start,end}=bounds(day,zone),key=env.CALENDAR_ENCRYPTION_KEY!;
      let access:string;
      if(grant.access_box&&grant.access_until>Date.now()/1000){
        access=await unseal(key,owner+':access',grant.access_box);
      }else{
        if(maxCalls<2)throw Error('Insufficient provider slots');
        const token=await tokenRequest(env,{grant_type:'refresh_token',refresh_token:await unseal(key,owner+':refresh',envelope)},limited);
        if(typeof token.access_token!=='string'||!token.access_token||token.access_token.length>4096)throw Error('Invalid access token');
        access=token.access_token;
        const next=token.refresh_token?await seal(key,owner+':refresh',token.refresh_token):envelope;
        const cached=await shortAccess(key,owner,token);
        const changed=await env.DB.prepare('UPDATE calendar_grants SET envelope=?,access_box=?,access_until=? WHERE owner=? AND envelope=?')
          .bind(next,cached.box,cached.until,owner,envelope).run();
        if(!changed.meta.changes)throw Error('Revoked');
        envelope=next;
      }
      const response=await limited('https://www.googleapis.com/calendar/v3/freeBusy',{method:'POST',redirect:'manual',
        headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
        body:JSON.stringify({timeMin:new Date(start).toISOString(),timeMax:new Date(end).toISOString(),items:[{id:'primary'}]})});
      if(response.status===401){
        await env.DB.prepare('UPDATE calendar_grants SET access_box=NULL,access_until=0 WHERE owner=? AND envelope=?').bind(owner,envelope).run();
        throw Error('Access expired');
      }
      const data=JSON.parse(new TextDecoder().decode(await readBytes(response,48*1024)));
      const record=data?.calendars?.primary;
      if(record?.errors?.length||!await current())throw Error('Free/busy unavailable');
      const blocks=intervals(record?.busy,start,end);
      return {blocks,notice:'Primary Calendar availability checked for '+day+'.'};
    }catch(e){
      if(e instanceof ExpiredGrant){
        await env.DB.prepare('DELETE FROM calendar_grants WHERE owner=? AND envelope=?').bind(owner,envelope).run();
        return {blocks:[],notice:'Calendar grant expired or revoked. Reconnect with /calendar connect. Plan uses manual commitments only.'};
      }
      return {blocks:[],notice:'Calendar availability unverified. Plan uses manual commitments only.'};
    }
  };
}
