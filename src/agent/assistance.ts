import { validStep, type Step } from './tools.ts';

const missing = {
  research: { tool:'research.public', question:'Which non-sensitive public topic should I research?' },
  task: { tool:'task.add', question:'What exact task title should I propose for approval?' },
  note: { tool:'memory.note', question:'What exact local note should I propose for approval?' }
} as const;
type Missing=keyof typeof missing;
export interface Assistance {blocker:string;decision:string;alternative:string;independent:string}
export function assistance(tool:string,id:number,pending:number):Assistance{
  const type=Object.values(missing).find(t=>t.tool===tool);
  return {blocker:'The requested action has no input.',decision:(type?.question??'Input required.')+' Use /answerjob '+id+' TEXT.',
    alternative:'Leave it parked or use /canceljob '+id+'.',independent:pending?'Use /run '+id+' for the independent profile check.':'No independent steps remain.'};
}
// Only explicit owner requests enter this grammar. The optional read is independent of the answer.
export function incompletePlan(objective:string){
  const m=/^(research|task|note)(?:\s*\|\s*profile ([a-z-]+))?$/.exec(objective);
  if(!m)return;
  const steps:Step[]=m[2]?[{tool:'profile.status',input:m[2]}]:[];
  return {steps,method:'Owner request',needs:missing[m[1] as Missing].tool,valid:steps.every(validStep)};
}
export function describeAssistance(info:Assistance){return [info.blocker,info.decision,info.alternative,info.independent].join('\n');}
