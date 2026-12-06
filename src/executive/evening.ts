import { localClock,settings,type ExecutiveContext } from './common.ts';
import { plannerCommand } from './planner.ts';
import { InputError } from './common.ts';

export function eveningRequest(text:string){
  return text.length<800 && !text.startsWith('/') && /\bevening\b/i.test(text) &&
    /\b(?:plan|schedule)\b/i.test(text) && /\b(?:availability|prioriti[sz]e|free time|plan my evening|evening plan)\b/i.test(text) &&
    !/\b(?:send|email|delete|cancel|approve|book|pay|transfer|add|create a task|tomorrow|next week)\b/i.test(text);
}
export async function eveningPlan(text:string,ctx:ExecutiveContext){
  const window=/\b(\d\d:\d\d)\s*(?:-|to|until)\s*(\d\d:\d\d)\b/i.exec(text);
  const date=/\b(\d{4}-\d\d-\d\d)\b/.exec(text)?.[1];
  const {timezone}=await settings(ctx.db,ctx.lease.owner);
  const today=localClock(timezone);
  if(!date&&today.minute>=21*60&&!window)return {text:'The suggested evening window has ended. Send /today YYYY-MM-DD HH:MM-HH:MM with your next available window.'};
  if(!window && /\d/.test(text.replace(date??'','')))return {text:'Please give the time window in 24-hour format, for example 18:00-21:00.'};
  const range=window?window[1]+'-'+window[2]:'18:00-21:00';
  try{
    const plan=await plannerCommand('/today',(date??today.day)+' '+range,ctx,text);
    return {...plan,text:(window?'Requested window ':'Assumed evening window ')+range+' in '+timezone+'.\n'+plan.text};
  }catch(e){if(e instanceof InputError)return {text:e.message};throw e;}
}
