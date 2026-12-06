import { dateValue, localClock, mutation, numberIn, requireInput, settings, type ExecutiveContext, type Task } from './common.ts';

export interface Commitment {start:number;finish:number;title:string}
export interface ScheduleSource {commitments(owner:string,day:string):Promise<Commitment[]>}
const hhmm=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
function minute(s:string){const [h,m]=s.split(':').map(Number);requireInput(h<24&&m<60,'Use a valid local clock time.');return h*60+m;}
function range(s:string){const m=/^(\d\d:\d\d)-(\d\d:\d\d)$/.exec(s);requireInput(m,'Use HH:MM-HH:MM.');
  const start=minute(m[1]),end=minute(m[2]);requireInput(end>start,'The end must follow the start on the same date.');return {start,end};}

export function schedule(tasks:Task[],commitments:Commitment[],day:string,start:number,end:number,buffer:number,completed:Set<number>,deferredIds:number[]=[],preferred:Set<number>=new Set()){
  const fixed=commitments.filter(c=>c.finish>start&&c.start<end).sort((a,b)=>a.start-b.start);
  const slots:{start:number;end:number}[]=[];let cursor=start, overlap=false;
  for(const c of fixed){if(c.start<cursor && cursor>start)overlap=true;if(c.start>cursor)slots.push({start:cursor,end:c.start});cursor=Math.max(cursor,c.finish);}
  if(cursor<end)slots.push({start:cursor,end});
  const available=slots.reduce((n,s)=>n+s.end-s.start,0);
  let reserve=buffer;
  for(const slot of [...slots].reverse()){const take=Math.min(reserve,slot.end-slot.start);slot.end-=take;reserve-=take;}
  const ranks:Record<string,number>={high:3,normal:2,low:1};
  const remaining=tasks.slice().sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||Number(preferred.has(b.id))-Number(preferred.has(a.id))||ranks[b.priority]-ranks[a.priority]||a.id-b.id);
  const scheduled:{id:number;start:number;end:number;title:string}[]=[];const finishes=new Map<number,number>();const deferred:string[]=[];
  while(remaining.length){
    const i=remaining.findIndex(t=>(JSON.parse(t.dependencies) as number[]).every(d=>completed.has(d)||finishes.has(d)));
    if(i<0){deferredIds.push(...remaining.map(t=>t.id));deferred.push(...remaining.map(t=>'#'+t.id+' '+t.title+' · dependency unfinished or unavailable'));break;}
    const t=remaining.splice(i,1)[0],earliest=Math.max(start,...(JSON.parse(t.dependencies) as number[]).map(d=>finishes.get(d)??start));
    const slot=slots.find(s=>s.end-Math.max(s.start,earliest)>=t.minutes);
    if(!slot){deferredIds.push(t.id);deferred.push('#'+t.id+' '+t.title+' · needs '+t.minutes+' uninterrupted minutes');continue;}
    const at=Math.max(slot.start,earliest),until=at+t.minutes;
    if(at>slot.start)slots.splice(slots.indexOf(slot),0,{start:slot.start,end:at});
    slot.start=until;finishes.set(t.id,until);scheduled.push({id:t.id,start:at,end:until,title:t.title});
  }
  return [day+' · '+hhmm(start)+'–'+hhmm(end)+' · buffer reserved '+(buffer-reserve)+' min',
    'Available after commitments and buffer: '+Math.max(0,available-buffer)+' min',
    ...fixed.map(c=>'Confirmed '+hhmm(c.start)+'–'+hhmm(c.finish)+' '+c.title),overlap?'Fixed commitments overlap. Review their times.':'',
    ...scheduled.sort((a,b)=>a.start-b.start).map(s=>'Suggested '+hhmm(s.start)+'–'+hhmm(s.end)+' #'+s.id+' '+s.title),
    ...deferred.map(t=>'Deferred '+t),!tasks.length?'No open tasks.':''].filter(Boolean).join('\n');
}

export async function plannerCommand(command:string,args:string,{db,lease,calendar}:ExecutiveContext,requestedTasks=''){
  const owner=lease.owner;
  const prefs=await settings(db,owner), clock=localClock(prefs.timezone);
  if(command==='/planning'){
    if(!args)return {text:'Timezone '+prefs.timezone+' · daily buffer '+prefs.buffer+' min. Use /planning timezone AREA/CITY or /planning buffer MINUTES.'};
    const m=/^(timezone|buffer) (\S+)$/.exec(args);requireInput(m,'Use timezone AREA/CITY or buffer MINUTES.');
    let {timezone,buffer}=prefs;
    if(m[1]==='timezone'){try{timezone=new Intl.DateTimeFormat('en',{timeZone:m[2]}).resolvedOptions().timeZone;}catch{requireInput(false,'Unknown IANA timezone.');}}
    else buffer=numberIn(m[2],0,240);
    return mutation('Planning settings saved. Fixed commitments use local wall time.',db.prepare('INSERT OR REPLACE INTO planner_settings(owner,timezone,buffer) VALUES(?,?,?)').bind(owner,timezone,buffer));
  }
  if(command==='/commitment'){
    const cancel=/^cancel (\d+)$/.exec(args);
    if(cancel){requireInput(await db.prepare('SELECT id FROM commitments WHERE owner=? AND id=?').bind(owner,Number(cancel[1])).first(),'Unknown commitment.');return mutation('Commitment cancelled.',db.prepare('DELETE FROM commitments WHERE owner=? AND id=?').bind(owner,Number(cancel[1])));}
    const m=/^(\S+) (\S+) (.{1,120})$/.exec(args);requireInput(m,'Use /commitment YYYY-MM-DD HH:MM-HH:MM TITLE or /commitment cancel ID.');
    const day=dateValue(m[1]),w=range(m[2]);const n=await db.prepare('SELECT count(*) n FROM commitments WHERE owner=? AND day=?').bind(owner,day).first<{n:number}>();
    requireInput((n?.n??0)<24,'Daily fixed-commitment limit reached.');
    return mutation('Confirmed local commitment #'+lease.memoryId+'.',db.prepare('INSERT INTO commitments(owner,id,day,start,finish,title) VALUES(?,?,?,?,?,?)').bind(owner,lease.memoryId,day,w.start,w.end,m[3]));
  }
  const tasks=(await db.prepare("SELECT * FROM executive_tasks WHERE owner=? AND status='open' ORDER BY id LIMIT 60").bind(owner).all<Task>()).results;
  if(command==='/review'){
    const overdue=tasks.filter(t=>t.due&&t.due<clock.day),upcoming=tasks.filter(t=>t.due&&t.due>=clock.day).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,5);
    const recorded=await db.prepare("SELECT count(*) n FROM executive_tasks WHERE owner=? AND status='done'").bind(owner).first<{n:number}>();
    const loads=new Map<string,number[]>();
    for(const task of tasks.filter(t=>t.due))loads.set(task.due,[...(loads.get(task.due)??[]),task.minutes]);
    const competing=[...loads].filter(([,durations])=>durations.length>1).map(([date,durations])=>date+' · '+durations.length+' tasks, '+durations.reduce((a,b)=>a+b,0)+' min');
    const marks=await db.prepare("SELECT count(*) n FROM milestones s JOIN memories m ON m.owner=s.owner AND m.id=s.goal WHERE s.owner=? AND s.progress<s.target AND m.archived IS NULL AND m.restricted=0 AND (m.archive_after IS NULL OR m.archive_after>unixepoch())").bind(owner).first<{n:number}>();
    return {text:['Incomplete recorded milestones '+(marks?.n??0),'Competing deadlines: '+(competing.join(', ')||'none recorded'),'Recorded completions '+recorded?.n+' · open '+tasks.length,'Overdue: '+(overdue.map(t=>'#'+t.id+' '+t.due).join(', ')||'none'),'Next deadlines: '+(upcoming.map(t=>'#'+t.id+' '+t.due).join(', ')||'none'),'Use /goal show ID for milestone progress and /today for capacity or dependency conflicts.'].join('\n')};
  }
  const previous=await db.prepare('SELECT day,availability,summary FROM day_plans WHERE owner=?').bind(owner).first<{day:string;availability:string;summary:string}>();
  const input=args||(previous?.day===clock.day?previous.availability:'');
  requireInput(input,'Use /today MINUTES or /today YYYY-MM-DD HH:MM-HH:MM. Use /replan with revised availability.');
  let day=clock.day,start=clock.minute,end:number;
  if(/^\d+$/.test(input))end=start+numberIn(input,1,1440);
  else{const m=/^(?:(\d{4}-\d\d-\d\d) )?(\S+)$/.exec(input);requireInput(m,'Invalid availability.');day=m[1]?dateValue(m[1]):day;const w=range(m[2]);start=w.start;end=w.end;}
  requireInput(day>=clock.day && end<=1440,'Choose a current or future window ending on the same date.');
  if(day===clock.day)start=Math.max(start,clock.minute);
  requireInput(end>start,'The available window has already ended.');
  // Local schedules cannot safely assign ambiguous or nonexistent hours on offset-change dates.
  const offset=(ms:number)=>new Intl.DateTimeFormat('en',{timeZone:prefs.timezone,timeZoneName:'longOffset'}).formatToParts(ms).find(p=>p.type==='timeZoneName')?.value;
  const noon=Date.parse(day+'T12:00:00Z');
  requireInput(offset(noon-86400000)===offset(noon+86400000),'Timezone offset changes near this date. Choose a day with unambiguous local times.');
  const source:ScheduleSource={commitments:async(o,d)=>(await db.prepare('SELECT start,finish,title FROM commitments WHERE owner=? AND day=?').bind(o,d).all<Commitment>()).results};
  const dependencies=(await db.prepare("SELECT DISTINCT t.id FROM executive_tasks p JOIN json_each(p.dependencies) j JOIN executive_tasks t ON t.owner=p.owner AND t.id=j.value WHERE p.owner=? AND p.status='open' AND t.status='done'").bind(owner).all<{id:number}>()).results;
  const deferredIds:number[]=[];
  const availability=await calendar?.(owner,day,prefs.timezone);
  const fixed=[...await source.commitments(owner,day),...(availability?.blocks??[])];
  const words=new Set(requestedTasks.toLowerCase().match(/[\p{L}\d]+/gu)??[]);
  const preferred=new Set(tasks.filter(t=>{
    const title=t.title.toLowerCase().match(/[\p{L}\d]+/gu)??[];
    return title.length>0&&title.every(w=>words.has(w));
  }).map(t=>t.id));
  const focus=requestedTasks?(preferred.size?'Requested tasks matched: '+[...preferred].map(id=>'#'+id).join(', ')+'. Earlier deadlines and dependencies still apply.':'No exact recorded task title matched. Showing the existing queue.'):'';
  const summary=schedule(tasks,fixed,day,start,end,prefs.buffer,new Set(dependencies.map(d=>d.id)),deferredIds,preferred);
  let message='';
  if(command==='/replan'&&previous){
    const proposed=(text:string)=>new Map([...text.matchAll(/^Suggested (\S+) #(\d+)/gm)].map(m=>[m[2],m[1]]));
    const before=proposed(previous.summary),after=proposed(summary);
    const moved=[...after].filter(([id,time])=>before.get(id)!==time).map(([id,time])=>'#'+id+' '+time);
    const removed=[...before.keys()].filter(id=>!after.has(id)).map(id=>'#'+id+(tasks.some(t=>t.id===Number(id))?' (see deferral below)':' (no longer open)'));
    message='Replanned from '+previous.day+' '+previous.availability+' to '+input+'.\nNew or moved: '+(moved.join(', ')||'none')+'. Removed from suggestions: '+(removed.join(', ')||'none')+'.\n';
  }

  const recordDeferrals=db.prepare('INSERT OR IGNORE INTO focus_deferrals(owner,task,day) SELECT ?,value,? FROM json_each(?) WHERE EXISTS(SELECT 1 FROM focus_settings WHERE owner=? AND enabled=1)').bind(owner,day,JSON.stringify(deferredIds),owner);
  return mutation([availability?.notice,focus,message+summary].filter(Boolean).join('\n'),recordDeferrals,db.prepare('INSERT OR REPLACE INTO day_plans(owner,day,availability,summary,deferred_count) VALUES(?,?,?,?,?)').bind(owner,day,input,summary,deferredIds.length));
}
