import { taskCommand } from '../executive/tasks.ts';
import { profileCommand, fields } from '../memory/profile.ts';
import { preparePublicQuery } from '../research/query.ts';
import type { ResearchProvider } from '../research/provider.ts';
import type { Changes, Database, Lease } from '../memory/repository.ts';
import { looksSensitive } from '../security/input.ts';

export type Level=0|1|2|3;
export interface Step {tool:string;input:string}
interface Context {owner:string;db:Database;lease:Lease;research?:ResearchProvider}
interface Result {text:string;changes?:Changes}
interface Tool {
  description:string; schema:string; valid:(input:string)=>boolean; output:'text'; level:Level;
  privacy:'owner-local'|'public-query'; resource:'local'|'search'; timeoutMs:number;
  effect:'read'|'internal-write'|'external-write'|'high-impact'; retry:'local-once'|'never';
  run:(input:string,context:Context)=>Promise<Result>;
}
const local={output:'text',privacy:'owner-local',resource:'local',timeoutMs:3000,retry:'local-once'} as const;
const bounded=(s:string)=>!!s.trim() && s.length<=320 && !looksSensitive(s);
export const tools:Readonly<Record<string,Tool>>=Object.freeze({
  'profile.status':{...local,description:'Check profile field permissions',schema:'profile field enum',valid:s=>fields.some(f=>f===s),level:0,effect:'read',
    run:(s,c)=>profileCommand(c.db,c.owner,s)},
  'plan.suggest':{...local,description:'Show a proposed action to the owner',schema:'nonempty text <=320',valid:bounded,level:0,effect:'read',
    run:async s=>({text:'Suggestion: '+s})},
  'task.add':{...local,description:'Create a single approved internal task',schema:'plain task title, 1–160 characters',valid:s=>bounded(s)&&s.length<=160&&!s.includes('|'),level:1,effect:'internal-write',
    run:async(s,c)=>taskCommand('/task','add '+s,c)},
  'memory.note':{...local,description:'Save one approved local note',schema:'nonempty text <=320',valid:bounded,level:1,effect:'internal-write',
    run:async s=>({text:'Saved an unshared local note.',changes:{memory:{op:'save',category:'note',text:s}}})},
  'research.public':{...local,description:'Search the exact owner-supplied public question',schema:'public query <=320',valid:s=>{try{return bounded(s)&&!!preparePublicQuery(s);}catch{return false;}},
    privacy:'public-query',resource:'search',timeoutMs:24000,retry:'never',level:0,effect:'read',run:async(s,c)=>{
      if(!c.research)throw Error('Search unavailable');return {text:await c.research.research(preparePublicQuery(s))};}},
  'external.write':{...local,description:'Reserved external-write interface',schema:'bounded description',valid:bounded,level:2,effect:'external-write',retry:'never',
    run:async()=>{throw Error('External writes disabled');}},
  'high-impact':{...local,description:'Disabled high-impact operation',schema:'bounded description',valid:bounded,level:3,effect:'high-impact',retry:'never',
    run:async()=>{throw Error('High-impact operations disabled');}},
});
export function validStep(value:unknown):value is Step {
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const s=value as Step;
  return Object.keys(s).length===2 && typeof s.tool==='string' && Object.hasOwn(tools,s.tool) && typeof s.input==='string' && tools[s.tool].valid(s.input);
}
// Host integrations accept a narrow input and a live grant. Job plans cannot
// supply a grant or use a host integration as a persisted step.
const integrations=Object.freeze({
  'voice.transcribe':{scope:'voice-input',valid:(s:string)=>s==='owner-note'},
  'voice.synthesize':{scope:'voice-output',valid:(s:string)=>s==='safe-summary'},
  'calendar.availability':{scope:'primary-freebusy',valid:(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)}
});
export const toolRegistry=Object.freeze({...tools,...integrations});
export function policy(step:Step,ownerAuthenticated:boolean,approval:boolean,scope?:string){
  if(Object.hasOwn(integrations,step.tool)){
    const tool=toolRegistry[step.tool as keyof typeof integrations];
    return ownerAuthenticated&&scope===tool.scope&&tool.valid(step.input)?'allowed':'denied';
  }
  if(!ownerAuthenticated||!validStep(step))return 'denied';
  const t=tools[step.tool];
  if(t.level===3)return 'disabled';
  if(t.level>=1&&!approval)return 'approval';
  if(t.level===2)return 'disabled';
  return 'allowed';
}
