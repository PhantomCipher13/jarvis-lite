import {focusReport} from '../executive/focus.ts';
import { policy, tools } from '../agent/tools.ts';
import type { Env } from '../config/env.ts';
import { summary } from '../executive/briefings.ts';
import { ExecutionBudget, limits } from '../intelligence/budget.ts';
import { Repository, type Database } from '../memory/repository.ts';
import { TavilyResearchProvider } from '../research/provider.ts';
import { looksSensitive } from '../security/input.ts';
import type { Schedule } from './engine.ts';

type ReadTool='focus.review'|'reminder.text'|'deadline.read'|'executive.summary'|'memory.maintenance'|'research.public';
interface Definition {
  objective:string; input:'none'|'text'|'task'|'public query'; tool:ReadTool;
  steps:readonly [ReadTool,'telegram.notify']; completion:string; privacy:'owner-local'|'public-query';
  permission:'owner schedule and notifications enabled'; maxModelCalls:0; maxProviderCalls:number;
  maxTelegramCalls:1; retry:'local once'|'never replay provider'; timeMs:number; destination:'owner private chat';
}
function define(objective:string,input:Definition['input'],tool:ReadTool):Definition{
  const search=tool==='research.public';
  return {objective,input,tool,steps:[tool,'telegram.notify'],completion:'Allowed read finished and owner delivery acknowledged',
    privacy:search?'public-query':'owner-local',permission:'owner schedule and notifications enabled',
    maxModelCalls:0,maxProviderCalls:search?1:0,maxTelegramCalls:1,retry:search?'never replay provider':'local once',
    timeMs:search?12000:3000,destination:'owner private chat'};
}
export const registry=Object.freeze({
  focus:define('Review recorded commitments and capacity','none','focus.review'),
  reminder:define('Deliver the saved reminder','text','reminder.text'),
  deadline:define('Check the open task and its current reminder','task','deadline.read'),
  briefing:define('Review today’s recorded priorities','none','executive.summary'),
  evening:define('Review recorded completions and obstacles','none','executive.summary'),
  weekly:define('Review the past week and next deadlines','none','executive.summary'),
  unfinished:define('Review open and blocked work','none','executive.summary'),
  maintenance:define('Inspect the first maintenance page without modifying memories','none','memory.maintenance'),
  research:define('Retrieve public-source excerpts for the configured query','public query','research.public')
});
export function definition(name:string):Definition|undefined{return Object.hasOwn(registry,name)?registry[name as keyof typeof registry]:undefined;}
export function validWorkflow(name:string,input:string){
  switch(definition(name)?.input){
    case 'none':return input==='';
    case 'task':return /^[1-9]\d*$/.test(input)&&Number.isSafeInteger(Number(input));
    case 'text':return !!input.trim()&&input.length<=240&&!looksSensitive(input);
    case 'public query':return policy({tool:'research.public',input},true,false)==='allowed';
    default:return false;
  }
}
export const taskReady="EXISTS(SELECT 1 FROM task_reminders r JOIN executive_tasks t ON t.owner=r.owner AND t.id=r.task WHERE r.owner=? AND r.task=? AND r.due_at=? AND r.state='pending' AND t.status='open')";
export async function renderLocal(db:Database,s:Schedule):Promise<string|null>{
  if(!validWorkflow(s.workflow,s.input))return null;
  switch(definition(s.workflow)?.tool){
    case 'reminder.text':return s.input;
    case 'focus.review':return focusReport(db,s.owner);
    case 'deadline.read':{
      const row=await db.prepare("SELECT title FROM executive_tasks WHERE owner=? AND id=? AND status='open' AND "+taskReady).bind(s.owner,Number(s.input),s.owner,Number(s.input),s.next_at).first<{title:string}>();
      return row?'Task reminder · '+row.title:null;
    }
    case 'memory.maintenance':{
      const issues=await new Repository(db).maintenance(s.owner,1,true);
      return 'Memory maintenance · first page, '+issues.filter(item=>item.issues.length>0).length+' item(s) flagged. Inspect with /maintenance.';
    }
    case 'executive.summary':return summary(db,s.owner,s.workflow as 'briefing'|'evening'|'weekly'|'unfinished');
    default:return null;
  }
}
export class ScheduledResearchError extends Error {
  readonly state:'failed'|'quota'|'unknown'|'skipped';
  constructor(state:ScheduledResearchError['state'],reason:string){super(reason);this.state=state;}
}
export async function researchWorkflow(env:Env,s:Schedule,run:number,fetcher:typeof fetch,authorize:()=>Promise<boolean>){
  if(!env.TAVILY_API_KEY||!validWorkflow('research',s.input))throw new ScheduledResearchError('failed','Provider unavailable or invalid query; no lookup.');
  const repo=new Repository(env.DB);
  // Telegram only admits nonnegative update IDs. Negative IDs isolate scheduled reservations.
  const claim=await repo.claim(s.owner,-run,6,45);
  if(claim.kind!=='work')throw new ScheduledResearchError('failed','Interactive owner lease busy; no lookup.');
  try{
    if(claim.limited)throw new ScheduledResearchError('quota','Interactive admission capacity reserved; no lookup.');
    const cap=limits(env);cap.milliseconds=Math.min(cap.milliseconds,registry.research.timeMs);
    cap.searches=Math.floor(cap.searches/2);
    cap.operations=Math.min(cap.operations,registry.research.maxProviderCalls);
    const budget=new ExecutionBudget(env.DB,claim.lease,cap);
    let started=false,returned=false,revoked=false;
    const transport=budget.fetcher(async(url,init)=>{
      if(!await authorize()){revoked=true;throw Error('consent changed');}
      started=true;
      const response=await fetcher(url,init);returned=true;return response;
    });
    const adapter=budget.research(new TavilyResearchProvider(env.TAVILY_API_KEY,transport));
    try{
      const reply=await tools['research.public'].run(s.input,{owner:s.owner,db:env.DB,lease:claim.lease,research:adapter});
      return reply.text;
    }catch{
      if(revoked)throw new ScheduledResearchError('skipped','Permission changed before the provider request.');
      if(!started&&budget.trace.budgetBlocked)throw new ScheduledResearchError('quota','Local provider budget blocked the lookup.');
      if(started&&!returned)throw new ScheduledResearchError('unknown','Provider request started; no response confirmed.');
      throw new ScheduledResearchError('failed',returned?'Provider returned an unusable response.':'Lookup failed before provider dispatch.');
    }
  } finally {
    // Account locally for the reservation even when the external request fails.
    try{await repo.stage(claim.lease,'Scheduled public lookup ended.');await repo.complete(claim.lease);}
    catch{await repo.release(claim.lease);}
  }
}
