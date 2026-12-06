import {focusCommand} from './focus.ts';
import {proactiveControls} from '../scheduling/controls.ts';
import { taskCommand } from './tasks.ts';
import { reviewCommand } from './briefings.ts';
import { schedulingCommand } from '../scheduling/commands.ts';
import { goalCommand } from './goals.ts';
import { plannerCommand } from './planner.ts';
import { InputError, type ExecutiveContext } from './common.ts';

export function naturalExecutive(text:string):[string,string]|undefined{
  if(/^(?:show|list) (?:me )?my open tasks[.!?]?$/i.test(text))return ['/tasks',''];
  let m=/^(?:add|create) (?:a )?task[: ]+(.+)$/i.exec(text);
  if(m)return ['/task','add '+m[1]];
  m=/^(complete|cancel) task #?(\d+)[.!]?$/i.exec(text);
  if(m)return ['/task',(m[1].toLowerCase()==='complete'?'done':'cancel')+' '+m[2]];
  m=/^(plan my day|replan)(?: for| with)? (\d+) (hours?|minutes?)[.!]?$/i.exec(text);
  if(m)return [m[1].toLowerCase()==='replan'?'/replan':'/today',String(Number(m[2])*(m[3].toLowerCase().startsWith('hour')?60:1))];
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
