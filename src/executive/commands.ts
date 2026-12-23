import {focusCommand} from './focus.ts';
import {proactiveControls} from '../scheduling/controls.ts';
import { taskCommand } from './tasks.ts';
import { reviewCommand } from './briefings.ts';
import { schedulingCommand } from '../scheduling/commands.ts';
import { goalCommand } from './goals.ts';
import { plannerCommand } from './planner.ts';
import { InputError, type ExecutiveContext } from './common.ts';

export function naturalExecutive(text:string):[string,string]|undefined{
  const query=text.trim().replace(/^(?:(?:please|could you|can you|would you)\s+){1,2}/i,'').replace(/[.!?]$/,'');
  const list=/^(?:show(?: me)?|list|what are) my (?:(open|pending|unfinished|completed|done|cancelled) )?(?:(high|low|normal)[ -]priority )?tasks$/i.exec(query);
  if(list){
    const state=list[1]?.toLowerCase();
    const filter=state==='completed'||state==='done'?'done':state==='cancelled'?'cancelled':'open';
    return ['/tasks',filter+(list[2]?' | priority='+list[2].toLowerCase():'')];
  }
  if(/^what tasks (?:do I (?:still )?have (?:open|left)|are (?:still )?(?:pending|open))$/i.test(query))return ['/tasks','open'];
  if(/^(?:show(?: me)?|list|what are) my (?:active |executive )?goals$/i.test(query))return ['/goals',''];
  // Require an explicit planning imperative and consume the entire duration.
  const plan=/^(plan my day|replan(?: my day)?) (?:for |with )?(?:(\d{1,2}) (?:hours?|hrs?)(?: (?:and )?(\d{1,2}) (?:minutes?|mins?))?|(\d{1,4}) (?:minutes?|mins?))(?: left| remaining)?$/i.exec(query);
  if(plan&&Number(plan[3]??0)<60)return [plan[1].toLowerCase().startsWith('replan')?'/replan':'/today',
    String(Number(plan[2]??0)*60+Number(plan[3]??plan[4]??0))];
  let m=/^(?:add|create) (?:a )?task[: ]+(.+)$/i.exec(text);
  if(m)return ['/task','add '+m[1]];
  m=/^(complete|cancel) task #?(\d+)[.!]?$/i.exec(text);
  if(m)return ['/task',(m[1].toLowerCase()==='complete'?'done':'cancel')+' '+m[2]];
}
export async function executiveCommand(command:string,args:string,ctx:ExecutiveContext){
  try{
    if(command==='/focus')return await focusCommand(args,ctx);
    if(command==='/proactive')return await proactiveControls(args,ctx);
    if(['/briefing','/evening','/weekly','/unfinished','/obstacle'].includes(command))return await reviewCommand(command,args,ctx);
    if(['/schedules','/schedule','/notifications'].includes(command))return await schedulingCommand(command,args,ctx);
    if(['/tasks','/task','/reminder'].includes(command))return await taskCommand(command,args,ctx);
    if(['/goal','/goals','/milestone'].includes(command))return await goalCommand(command,args,ctx);
    if(['/today','/replan','/reviewday','/commitment','/planning'].includes(command))return await plannerCommand(command==='/reviewday'?'/review':command,args,ctx);
  }catch(error){if(error instanceof InputError)return {text:error.message};throw error;}
}
