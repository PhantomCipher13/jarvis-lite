import { localClock, mutation, requireInput, settings, type ExecutiveContext, type Task } from './common.ts';
import { schedule, type Commitment } from './planner.ts';
import { looksSensitive } from '../security/input.ts';
import type { Database } from '../memory/repository.ts';

const nextDay=(date:string,delta:number)=>new Date(Date.parse(date+'T12:00:00Z')+delta*86400000).toISOString().slice(0,10);
const hhmm=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const label=(s:string)=>looksSensitive(s)?'[private item]':s.replace(/[\r\n]+/g,' ').slice(0,100);
type Kind='briefing'|'evening'|'weekly'|'unfinished';
export async function summary(db:Database,owner:string,kind:Kind,at=new Date(),calendar?:ExecutiveContext['calendar']){
  const pref=await settings(db,owner),today=localClock(pref.timezone,at),day=today.day;
  const windowStart=kind==='weekly'?nextDay(day,-6):day;
  const horizon=nextDay(day,kind==='weekly'?7:1);
  const open=(await db.prepare("SELECT id,title,project,priority,status,due,minutes,dependencies FROM executive_tasks WHERE owner=? AND status='open' ORDER BY CASE WHEN due='' THEN '9999' ELSE due END,CASE priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END,id LIMIT 60").bind(owner).all<Task>()).results;
  const visible=open.map(t=>({...t,title:label(t.title),project:label(t.project)}));
  const commitments=(await db.prepare('SELECT day,start,finish,title FROM commitments WHERE owner=? AND day BETWEEN ? AND ? ORDER BY day,start LIMIT 25').bind(owner,day,horizon).all<Commitment&{day:string}>()).results;
  const todayFixed:Commitment[]=commitments.filter(c=>c.day===day).map(c=>({...c,title:label(c.title)}));
  const deps=(await db.prepare("SELECT DISTINCT t.id FROM executive_tasks p JOIN json_each(p.dependencies) d JOIN executive_tasks t ON t.owner=p.owner AND t.id=d.value WHERE p.owner=? AND p.status='open' AND t.status='done'").bind(owner).all<{id:number}>()).results;
  const done=new Set(deps.map(d=>d.id));
  const ready=visible.filter(t=>(JSON.parse(t.dependencies) as number[]).every(id=>done.has(id)));
  const deadlines=visible.filter(t=>t.due&&t.due<=horizon);
  const groups=new Map<string,number>();
  for(const t of deadlines)groups.set(t.due,(groups.get(t.due)||0)+1);
  const clashes=[...groups].filter(([,n])=>n>1).map(([d,n])=>n+' deadlines on '+d);
  const projectRows=await db.prepare("SELECT text FROM memories WHERE owner=? AND category='project' AND confirmed=1 AND restricted=0 AND archived IS NULL AND (archive_after IS NULL OR archive_after>unixepoch()) ORDER BY CASE importance WHEN 'high' THEN 0 ELSE 1 END,updated_at DESC LIMIT 4").bind(owner).all<{text:string}>();
  const projects=[...new Set([...visible.map(t=>t.project),...projectRows.results.map(r=>label(r.text))].filter(Boolean))].slice(0,6);
  const goals=(await db.prepare("SELECT m.text,s.title,s.progress,s.target FROM executive_goals g JOIN memories m ON m.owner=g.owner AND m.id=g.id LEFT JOIN milestones s ON s.owner=g.owner AND s.goal=g.id WHERE g.owner=? AND m.restricted=0 AND m.archived IS NULL AND (m.archive_after IS NULL OR m.archive_after>unixepoch()) ORDER BY g.id DESC,s.id LIMIT 8").bind(owner).all<{text:string;title:string|null;progress:number;target:number}>()).results;
  const lines=[kind+' · '+day+' · '+pref.timezone,
    'Open tasks '+visible.length+' · dependency-blocked '+(visible.length-ready.length),
    'Deadlines through '+horizon+': '+(deadlines.slice(0,5).map(t=>'#'+t.id+' '+t.title+' ('+t.due+')').join(', ')||'none recorded'),
    'Suggested priorities: '+(ready.slice(0,3).map(t=>'#'+t.id+' '+t.title).join(' · ')||'no ready task recorded'),
    'Deadline conflicts: '+(clashes.slice(0,3).join(', ')||'none recorded')];
  if(kind==='unfinished'){
    lines.push('Unfinished high priorities: '+(visible.filter(t=>t.priority==='high').slice(0,5).map(t=>'#'+t.id+' '+t.title).join(', ')||'none recorded'));
    return lines.join('\n');
  }
  lines.push('Recorded projects: '+(projects.join(', ')||'none recorded'),
    'Recorded goals and milestones: '+(goals.slice(0,4).map(g=>label(g.text)+(g.title?' · '+label(g.title)+' '+g.progress+'/'+g.target:' · no milestone')).join('; ')||'none'),
    'Confirmed commitments: '+(commitments.slice(0,5).map(c=>c.day+' '+hhmm(c.start)+'–'+hhmm(c.finish)+' '+label(c.title)).join('; ')||'none recorded'));
  if(kind==='briefing'){
    const external=await calendar?.(owner,day,pref.timezone);
    if(external?.notice){lines.push(external.notice);todayFixed.push(...external.blocks);lines.push(...external.blocks.slice(0,8).map(b=>'Busy '+hhmm(b.start)+'–'+hhmm(b.finish)));}
    const reminders=(await db.prepare("SELECT t.title,r.due_at FROM task_reminders r JOIN executive_tasks t ON t.owner=r.owner AND t.id=r.task WHERE r.owner=? AND r.state='pending' AND t.status='open' AND r.due_at BETWEEN ? AND ? ORDER BY r.due_at LIMIT 4").bind(owner,Math.floor(at.getTime()/1000),Math.floor(at.getTime()/1000)+86400).all<{title:string;due_at:number}>()).results;
    lines.push('Reminders in next 24h: '+(reminders.map(r=>label(r.title)).join(', ')||'none recorded'));
    const saved=await db.prepare('SELECT summary FROM day_plans WHERE owner=? AND day=?').bind(owner,day).first<{summary:string}>();
    const header=saved?.summary.match(/^\d{4}-\d\d-\d\d · (\d\d):(\d\d)–(\d\d):(\d\d)/);
    if(header){
      const start=Math.max(today.minute,Number(header[1])*60+Number(header[2])),end=Number(header[3])*60+Number(header[4]);
      if(end>start){
        const plan=schedule(visible,todayFixed,day,start,end,pref.buffer,done).split('\n');
        const deferrals=plan.filter(l=>l.startsWith('Deferred'));
        lines.push('Remaining recorded availability: '+hhmm(start)+'–'+hhmm(end)+' · buffer '+pref.buffer+' min',
          'Deferred '+deferrals.length+(deferrals.length?' · '+deferrals.slice(0,3).join('; '):''));
      }else lines.push('Recorded availability has ended. Supply a new window with /today.');
    }else lines.push('Available time unknown. Set /today with a window to check feasibility. Task durations are estimates.');
  }else{
    const since=Math.floor(Date.parse(windowStart+'T00:00:00Z')/1000)-86400;
    const recent=(await db.prepare("SELECT title,project,updated FROM executive_tasks WHERE owner=? AND status='done' AND updated BETWEEN ? AND ? ORDER BY updated DESC LIMIT 20").bind(owner,since,Math.floor(at.getTime()/1000)).all<{title:string;project:string;updated:number}>()).results.filter(t=>localClock(pref.timezone,new Date(t.updated*1000)).day>=windowStart);
    lines.push('Recorded completions since '+windowStart+' (up to 20): '+(recent.map(t=>label(t.title)+(t.project?' ['+label(t.project)+']':'')).join(', ')||'none'),
      'Reported obstacles: '+((await db.prepare('SELECT note FROM review_obstacles WHERE owner=? AND day BETWEEN ? AND ? ORDER BY day DESC LIMIT 3').bind(owner,windowStart,day).all<{note:string}>()).results.map(r=>label(r.note)).join('; ')||'none reported'),
      'Commitment attendance is unrecorded. Record completions with /task done or an obstacle with /obstacle TEXT.');
    if(kind==='weekly')lines.push('Next week: compare the listed deadlines against available windows. Bringing a deferred task forward uses time reserved for another task or rest. Project labels and milestones above are the recorded evidence of progress.');
    else lines.push('Tomorrow: start with the earliest ready deadline and confirm your available time.');
  }
  return lines.join('\n');
}
export async function reviewCommand(command:string,args:string,{db,lease,calendar}:ExecutiveContext){
  if(command==='/obstacle'){
    requireInput(args.length>0&&args.length<=200&&!looksSensitive(args),'Use /obstacle followed by a short non-sensitive update of up to 200 characters.');
    const {timezone}=await settings(db,lease.owner);
    return mutation('Today’s obstacle updated.',db.prepare('INSERT OR REPLACE INTO review_obstacles(owner,day,note) VALUES(?,?,?)').bind(lease.owner,localClock(timezone).day,args));
  }
  return {text:await summary(db,lease.owner,command.slice(1) as Kind,new Date(),calendar)};
}
