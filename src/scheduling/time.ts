import { dateValue, localClock, requireInput } from '../executive/common.ts';

export type Recurrence='once'|'daily'|'weekly';
export function timestamp(input:string){
  requireInput(/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(input),'Use YYYY-MM-DDTHH:MM with Z or an explicit offset.');
  dateValue(input.slice(0,10));
  const value=Date.parse(input)/1000;
  requireInput(Number.isSafeInteger(value)&&value>Date.now()/1000,'Choose a valid future time.');
  return value;
}
export function clockMinute(s:string){
  requireInput(/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s),'Use HH:MM in 24-hour time.');
  return Number(s.slice(0,2))*60+Number(s.slice(3));
}
export function quiet(minute:number,start:number,end:number){
  return start<end?minute>=start&&minute<end:start>end&&(minute>=start||minute<end);
}
const midnight=(day:string)=>Date.parse(day+'T00:00:00Z')/1000;
export function following(anchor:number,zone:string,repeat:Recurrence,now:number):number|null{
  if(repeat==='once')return null;
  const initial=localClock(zone,new Date(anchor*1000)),today=localClock(zone,new Date(now*1000));
  const step=repeat==='daily'?86400:604800;
  const first=midnight(initial.day),elapsed=midnight(today.day)-first;
  const day=first+Math.max(0,Math.floor(elapsed/step))*step;
  for(let i=0;i<3;i++){
    const target=day+i*step+initial.minute*60;
    let guess=target;
    for(let j=0;j<4;j++){
      const wall=localClock(zone,new Date(guess*1000));
      const diff=target-midnight(wall.day)-wall.minute*60;
      if(!diff){if(guess>now)return guess;break;}
      guess+=diff;
    }
  }
  throw Error('No unambiguous next local time within scheduling horizon');
}
