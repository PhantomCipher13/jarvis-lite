import { localClock } from '../executive/common.ts';
import { following, quiet, type Recurrence } from './time.ts';
import { definition, renderLocal, researchWorkflow, taskReady, validWorkflow } from './workflows.ts';
import { owners, type Env } from '../config/env.ts';
import { sendText } from '../telegram/messages.ts';

export interface Schedule {id:number;owner:string;workflow:string;input:string;timezone:string;recurrence:Recurrence;anchor:number;next_at:number}
interface Run {id:number;state:string;attempts:number;lease_until:number;prepared_text:string|null}
export type Render=(schedule:Schedule,runId:number)=>Promise<string|null>;
const allowed="EXISTS(SELECT 1 FROM schedules s JOIN notification_settings p ON p.owner=s.owner WHERE s.id=schedule_runs.schedule AND s.next_at=schedule_runs.due AND s.enabled=1 AND s.cancelled=0 AND p.enabled=1)";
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
  const claim=await db.prepare("UPDATE schedule_runs SET token=?,lease_until=? WHERE schedule=? AND due=? AND lease_until<=? AND state IN ('pending','working','searching','prepared','dispatching') AND "+allowed+" RETURNING id,state,attempts,lease_until,prepared_text").bind(token,now+90,s.id,s.next_at,now).first<Run>();
  if(!claim)return;
  const run=claim;
  async function finish(result:string){
    const next=following(s.anchor,s.timezone,s.recurrence,Math.max(s.next_at,clock()));
    const guard='EXISTS(SELECT 1 FROM schedule_runs WHERE id=? AND token=?)';
    const writes=[db.prepare('UPDATE schedules SET next_at=?,check_at=?,enabled=?,last_result=?,updated=? WHERE id=? AND next_at=? AND enabled=1 AND cancelled=0 AND '+guard).bind(next??s.next_at,next??s.next_at,Number(next!==null),result,clock(),s.id,s.next_at,run.id,token)];
    if(s.workflow==='deadline'&&result==='sent')writes.push(db.prepare("UPDATE task_reminders SET state='sent' WHERE owner=? AND task=? AND due_at=? AND state='pending' AND "+guard).bind(s.owner,Number(s.input),s.next_at,run.id,token));
    writes.push(db.prepare('UPDATE schedule_runs SET state=?,prepared_text=NULL,token=NULL,lease_until=0 WHERE id=? AND token=?').bind(result,run.id,token));
    await db.batch(writes);
  }
  if(run.state==='dispatching'||run.state==='searching'){await finish('unknown');return;}
  if(!validWorkflow(s.workflow,s.input)){await finish('failed');return;}
  if(now-s.next_at>=86400){await finish('missed');return;}
  if(run.attempts>=2&&run.state!=='prepared'){await finish('failed');return;}
  async function quietNow(){
    const pref=await db.prepare("SELECT p.quiet_start,p.quiet_end,coalesce(z.timezone,'Asia/Kolkata') zone FROM notification_settings p LEFT JOIN planner_settings z USING(owner) WHERE p.owner=? AND p.enabled=1").bind(s.owner).first<{quiet_start:number;quiet_end:number;zone:string}>();
    return !pref||(pref.quiet_start!==pref.quiet_end&&quiet(localClock(pref.zone,new Date(clock()*1000)).minute,pref.quiet_start,pref.quiet_end));
  }
  async function defer(){
    await db.batch([db.prepare("UPDATE schedules SET check_at=? WHERE id=? AND next_at=? AND EXISTS(SELECT 1 FROM schedule_runs WHERE id=? AND token=?)").bind(clock()+900,s.id,s.next_at,run.id,token),db.prepare("UPDATE schedule_runs SET state=CASE WHEN prepared_text IS NULL THEN 'pending' ELSE 'prepared' END,lease_until=0,token=NULL WHERE id=? AND token=?").bind(run.id,token)]);
  }
  if(await quietNow()){await defer();return;}
  let text=run.prepared_text;
  if(run.state!=='prepared'){
    const search=s.workflow==='research',day=now-now%86400;
    const reserved=await db.prepare("UPDATE schedule_runs SET state=?,attempts=attempts+1,started=? WHERE id=? AND token=? AND "+allowed+" AND (SELECT coalesce(sum(attempts),0) FROM schedule_runs WHERE owner=? AND started>=?)<8").bind(search?'searching':'working',now,run.id,token,s.owner,day).run();
    if(!reserved.meta.changes){await finish('quota');return;}
    const authorized=async()=>owners(env.TELEGRAM_OWNER_IDS).has(s.owner)&&!await quietNow()&&Boolean(await db.prepare('SELECT 1 FROM schedule_runs WHERE id=? AND token=? AND lease_until>? AND '+allowed).bind(run.id,token,clock()).first());
    let timer:ReturnType<typeof setTimeout>|undefined;
    try{
      const work=search?researchWorkflow(env,s,run.id,fetcher,authorized):render?render(s,run.id):renderLocal(db,s);
      text=await Promise.race([work,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('deadline')),definition(s.workflow)!.timeMs);})]);
    }catch{
      if(search||run.attempts>=1)await finish('failed');else await defer();
      return;
    }finally{clearTimeout(timer);}
    if(search&&text){
      text=('Public search excerpts · '+s.input+'\n'+text).slice(0,3800);
      const saved=await db.prepare("UPDATE schedule_runs SET state='prepared',work_result='public lookup returned',prepared_text=? WHERE id=? AND token=? AND lease_until>? AND "+allowed).bind(text,run.id,token,clock()).run();
      if(!saved.meta.changes){await finish('skipped');return;}
    }
  }
  if(!text){await finish('skipped');return;}
  if(!owners(env.TELEGRAM_OWNER_IDS).has(s.owner)){await finish('skipped');return;}
  if(await quietNow()){await defer();return;}
  const ready=db.prepare("UPDATE schedule_runs SET state='dispatching' WHERE id=? AND token=? AND lease_until>? AND "+allowed+(s.workflow==='deadline'?' AND '+taskReady:''));
  const marked=await ready.bind(run.id,token,clock(),...(s.workflow==='deadline'?[s.owner,Number(s.input),s.next_at]:[])).run();
  if(!marked.meta.changes){await finish('skipped');return;}
  try{await sendText(env.TELEGRAM_BOT_TOKEN,s.owner,text.slice(0,3900),fetcher);}
  catch{await finish('unknown');return;}
  await finish('sent');
}
