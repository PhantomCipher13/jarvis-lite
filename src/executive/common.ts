import type { Changes, Database, Lease, Statement } from '../memory/repository.ts';
export interface ExecutiveContext {db:Database;lease:Lease;calendar?:import('../calendar/availability.ts').CalendarSource}
export interface Reply {text:string;changes?:Changes}
export class InputError extends Error {}
export function requireInput(value:unknown,message:string):asserts value {if(!value)throw new InputError(message);}
export function numberIn(value:string,min:number,max:number){
  const n=Number(value);requireInput(/^\d+$/.test(value)&&Number.isSafeInteger(n)&&n>=min&&n<=max,'Expected a whole number between '+min+' and '+max+'.');return n;
}
export function dateValue(s:string){requireInput(/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s,'Use a valid YYYY-MM-DD date.');return s;}
export function parts(input:string,allowed:string[]){
  const [title,...segments]=input.split('|').map(s=>s.trim());const values:Record<string,string>=Object.create(null);
  for(const segment of segments){
    const match=/^([a-z]+)=(.*)$/.exec(segment);
    requireInput(match&&allowed.includes(match[1])&&!(match[1] in values),'Unknown or repeated option. Allowed: '+allowed.join(', '));
    values[match[1]]=match[2].trim();
  }
  return {title,values};
}
export function mutation(text:string,...writes:Statement[]):Reply{return {text,changes:{writes}};}
export interface Task {id:number;title:string;description:string;project:string;due:string;minutes:number;dependencies:string;milestone:number|null;priority:string;status:string}
export async function settings(db:Database,owner:string){
  return await db.prepare('SELECT timezone,buffer FROM planner_settings WHERE owner=?').bind(owner).first<{timezone:string;buffer:number}>()??{timezone:'Asia/Kolkata',buffer:15};
}
const clockFormats=new Map<string,Intl.DateTimeFormat>();
export function localClock(zone:string,at=new Date()){
  let f=clockFormats.get(zone);
  if(!f){
    f=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    if(clockFormats.size>=8)clockFormats.clear();
    clockFormats.set(zone,f);
  }
  const v=Object.fromEntries(f.formatToParts(at).map(p=>[p.type,p.value]));
  return {day:v.year+'-'+v.month+'-'+v.day,minute:Number(v.hour)*60+Number(v.minute)};
}
