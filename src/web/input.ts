import { MAX_INPUT } from '../config/env.ts';
import { looksLikeCredential } from '../security/input.ts';
import type { WebKey } from '../memory/repository.ts';

export type Operation =
  | {kind:'history'|'planning'}
  | {kind:'memory'|'tasks';page:number}
  | {kind:'command';text:string;chat?:boolean};

export function requestKey(headers:Headers):WebKey|undefined {
  const id=headers.get('idempotency-key');
  if(!id||!/^\d{13}\.[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id))return;
  if(Math.abs(Date.now()-Number(id.slice(0,13)))>300_000)return;
  return `web:${id}`;
}

export function operation(route:string, body:unknown):Operation|undefined {
  if(!body||typeof body!=='object'||Array.isArray(body))return;
  const data=body as Record<string,unknown>;
  const only=(...names:string[])=>Object.keys(data).every(k=>names.includes(k));
  const page=data.page===undefined?1:data.page;
  const text=typeof data.text==='string'?data.text.trim():'';
  switch(route){
    case 'history': case 'planning':
      if(only())return {kind:route};
      break;
    case 'providers':case 'usage':case 'capabilities':
      if(only())return {kind:'command',text:'/'+route};
      break;
    case 'goals':case 'memory':case 'tasks':
      if(!only('page')||typeof page!=='number'||!Number.isSafeInteger(page)||page<1||page>10000)return;
      return route==='goals'?{kind:'command',text:'/goals '+page}:{kind:route,page};
    case 'chat':
      if(!only('text')||!text||text.length>MAX_INPUT||text.includes('\0')||looksLikeCredential(text))return;
      // Typed controls for grants, jobs, schedules and integrations stay on Telegram.
      if(text.startsWith('/')&&!/^\/(?:decide|plan|continue|trace|research)(?:\s|$)/i.test(text))return;
      return {kind:'command',text,chat:true};
    case 'tasks/create':{
      const title=typeof data.title==='string'?data.title.trim():'';
      const priority=data.priority===undefined?'normal':data.priority;
      const minutes=data.minutes===undefined?30:data.minutes;
      if(!only('title','priority','minutes')||!title||title.length>160||/[|\p{Cc}]/u.test(title)||
        looksLikeCredential(title)||typeof priority!=='string'||!['low','normal','high'].includes(priority)||
        typeof minutes!=='number'||!Number.isInteger(minutes)||minutes<1||minutes>1440)return;
      return {kind:'command',text:'/task add '+title+' | priority='+priority+' | minutes='+minutes};
    }
    case 'tasks/complete':case 'tasks/cancel':
      if(only('id')&&typeof data.id==='number'&&Number.isSafeInteger(data.id)&&data.id>0)
        return {kind:'command',text:'/task '+(route==='tasks/complete'?'done ':'cancel ')+data.id};
  }
}
