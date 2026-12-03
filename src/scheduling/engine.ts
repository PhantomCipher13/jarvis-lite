import { Repository, type Database } from '../memory/repository.ts';
import { localClock, settings } from '../executive/common.ts';
import { following, quiet, type Recurrence } from './time.ts';
import { owners, type Env } from '../config/env.ts';
import { sendText } from '../telegram/messages.ts';

export interface Schedule {id:number;owner:string;workflow:string;input:string;timezone:string;recurrence:Recurrence;anchor:number;next_at:number}
interface Run {id:number;state:string;attempts:number;lease_until:number}
export type Render=(schedule:Schedule,runId:number)=>Promise<string|null>;
const allowed="EXISTS(SELECT 1 FROM schedules s JOIN notification_settings p ON p.owner=s.owner WHERE s.id=schedule_runs.schedule AND s.next_at=schedule_runs.due AND s.enabled=1 AND s.cancelled=0 AND p.enabled=1)";
const taskReady="EXISTS(SELECT 1 FROM task_reminders r JOIN executive_tasks t ON t.owner=r.owner AND t.id=r.task WHERE r.owner=? AND r.task=? AND r.due_at=? AND r.state='pending' AND t.status='open')";
export async function renderLocal(db:Database,s:Schedule):Promise<string|null>{
  if(s.workflow==='reminder')return s.input;
  if(s.workflow==='deadline'){
    const row=await db.prepare("SELECT title FROM executive_tasks WHERE owner=? AND id=? AND status='open' AND "+taskReady).bind(s.owner,Number(s.input),s.owner,Number(s.input),s.next_at).first<{title:string}>();
    return row?'Task reminder · '+row.title:null;
  }
  if(s.workflow==='maintenance'){
    const rows=await new Repository(db).maintenance(s.owner,1);
    return 'Memory maintenance · first page, '+rows.length+' item(s) flagged. Inspect locally with /maintenance.';
  }
  if(!['briefing','evening','weekly','unfinished'].includes(s.workflow))return null;
  const tasks=await db.prepare("SELECT title FROM executive_tasks WHERE owner=? AND status='open' ORDER BY CASE WHEN due='' THEN '9999' ELSE due END,id LIMIT 3").bind(s.owner).all<{title:string}>();
  return s.workflow+' · open tasks\n'+(tasks.results.map(t=>t.title).join('\n')||'No open tasks.');
}

export async function tick(env:Env,fetcher:typeof fetch=fetch,clock=()=>Math.floor(Date.now()/1000),render?:Render){
  const db=env.DB,now=clock();
  const permitted=owners(env.TELEGRAM_OWNER_IDS);
  const row=await db.prepare("SELECT s.* FROM schedules s JOIN notification_settings p ON s.owner=p.owner WHERE s.enabled=1 AND s.cancelled=0 AND p.enabled=1 AND s.check_at<=? ORDER BY s.check_at,s.id LIMIT 1").bind(now).first<Schedule>();
  if(!row)return;
  const s=row;
  const delay=(until:number)=>db.prepare('UPDATE schedules SET check_at=? WHERE id=? AND next_at=?').bind(until,s.id,s.next_at).run();
  if(!permitted.has(s.owner)||!env.TELEGRAM_BOT_TOKEN){await delay(now+3600);return;}
  const previous=await db.prepare('SELECT id,state,attempts,lease_until FROM schedule_runs WHERE schedule=? AND due=?').bind(s.id,s.next_at).first<Run>();
  if(previous&&previous.lease_until>now){await delay(previous.lease_until);return;}
  const token=crypto.randomUUID();
  await db.prepare("INSERT INTO schedule_runs(schedule,owner,due,state,started) VALUES(?,?,?,'pending',?) ON CONFLICT(schedule,due) DO NOTHING").bind(s.id,s.owner,s.next_at,now).run();
  const claim=await db.prepare("UPDATE schedule_runs SET token=?,lease_until=? WHERE schedule=? AND due=? AND lease_until<=? AND state IN ('pending','working','dispatching') AND "+allowed+" RETURNING id,state,attempts,lease_until").bind(token,now+90,s.id,s.next_at,now).first<Run>();
  if(!claim)return;
  const run=claim;
  async function finish(result:string){
    const next=following(s.anchor,s.timezone,s.recurrence,Math.max(s.next_at,clock()));
    const guard='EXISTS(SELECT 1 FROM schedule_runs WHERE id=? AND token=?)';
    const writes=[db.prepare('UPDATE schedules SET next_at=?,check_at=?,enabled=?,last_result=?,updated=? WHERE id=? AND next_at=? AND enabled=1 AND cancelled=0 AND '+guard).bind(next??s.next_at,next??s.next_at,Number(next!==null),result,clock(),s.id,s.next_at,run.id,token)];
    if(s.workflow==='deadline'&&result==='sent')writes.push(db.prepare("UPDATE task_reminders SET state='sent' WHERE owner=? AND task=? AND due_at=? AND state='pending' AND "+guard).bind(s.owner,Number(s.input),s.next_at,run.id,token));
    writes.push(db.prepare('UPDATE schedule_runs SET state=?,token=NULL,lease_until=0 WHERE id=? AND token=?').bind(result,run.id,token));
    await db.batch(writes);
  }
  if(run.state==='dispatching'){await finish('unknown');return;}
  if(now-s.next_at>=86400){await finish('missed');return;}
  if(run.attempts>=2){await finish('failed');return;}
  async function quietNow(){
    const pref=await db.prepare("SELECT p.quiet_start,p.quiet_end,coalesce(z.timezone,'Asia/Kolkata') zone FROM notification_settings p LEFT JOIN planner_settings z USING(owner) WHERE p.owner=? AND p.enabled=1").bind(s.owner).first<{quiet_start:number;quiet_end:number;zone:string}>();
    return !pref||quiet(localClock(pref.zone,new Date(clock()*1000)).minute,pref.quiet_start,pref.quiet_end);
  }
  async function defer(){
    await db.batch([db.prepare("UPDATE schedules SET check_at=? WHERE id=? AND next_at=? AND EXISTS(SELECT 1 FROM schedule_runs WHERE id=? AND token=?)").bind(clock()+900,s.id,s.next_at,run.id,token),db.prepare("UPDATE schedule_runs SET state='pending',lease_until=0,token=NULL WHERE id=? AND token=?").bind(run.id,token)]);
  }
  if(await quietNow()){await defer();return;}
  const day=now-now%86400;
  const reserved=await db.prepare("UPDATE schedule_runs SET state='working',attempts=attempts+1,started=? WHERE id=? AND token=? AND "+allowed+" AND (SELECT coalesce(sum(attempts),0) FROM schedule_runs WHERE owner=? AND started>=?)<8").bind(now,run.id,token,s.owner,day).run();
  if(!reserved.meta.changes){await finish('quota');return;}
  let text:string|null;
  try{text=await (render?render(s,run.id):renderLocal(db,s));}
  catch{if(run.attempts>=1)await finish('failed');else await defer();return;}
  if(!text){await finish('skipped');return;}
  if(await quietNow()){await defer();return;}
  const ready=db.prepare("UPDATE schedule_runs SET state='dispatching' WHERE id=? AND token=? AND lease_until>? AND "+allowed+(s.workflow==='deadline'?' AND '+taskReady:''));
  const marked=await ready.bind(run.id,token,clock(),...(s.workflow==='deadline'?[s.owner,Number(s.input),s.next_at]:[])).run();
  if(!marked.meta.changes){await finish('skipped');return;}
  try{await sendText(env.TELEGRAM_BOT_TOKEN,s.owner,text.slice(0,3900),fetcher);}
  catch{await finish('unknown');return;}
  await finish('sent');
}
