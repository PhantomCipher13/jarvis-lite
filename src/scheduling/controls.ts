import {mutation,requireInput,type ExecutiveContext} from '../executive/common.ts';

export async function proactiveControls(args:string,{db,lease}:ExecutiveContext){
  const owner=lease.owner;
  if(args==='stop'||args==='resume'){
    const stop=args==='stop';
    return mutation(stop?'Emergency stop recorded for all your proactive work. An already-dispatched request may finish. Interactive commands remain available.':'Stop cleared. Notification consent and individual schedule settings still apply.',
      db.prepare('INSERT INTO notification_settings(owner,stopped) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET stopped=excluded.stopped').bind(owner,Number(stop)));
  }
  const limit=/^limit ([0-8])$/.exec(args);
  if(limit)return mutation('Daily proactive notification ceiling set to '+limit[1]+'.',db.prepare('INSERT INTO notification_settings(owner,daily_limit) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET daily_limit=excluded.daily_limit').bind(owner,Number(limit[1])));
  if(args==='jobs'){
    const jobs=await db.prepare("SELECT id,state,needs_tool,reason FROM executive_jobs WHERE owner=? AND state<>'completed' ORDER BY id DESC LIMIT 10").bind(owner).all<{id:number;state:string;needs_tool:string|null;reason:string}>();
    const runs=await db.prepare('SELECT schedule,state,work_result FROM schedule_runs WHERE owner=? ORDER BY id DESC LIMIT 10').bind(owner).all<{schedule:number;state:string;work_result:string}>();
    return {text:['Jobs',...jobs.results.map(j=>'#'+j.id+' '+(j.needs_tool?'owner input pending · ':'')+j.state+' '+j.reason),'Recent schedule occurrences',...runs.results.map(r=>'#'+r.schedule+' '+r.state+' '+r.work_result)].join('\n')};
  }
  const retry=/^retry (\d+)$/.exec(args);
  if(retry){
    const id=Number(retry[1]);
    const row=await db.prepare("SELECT r.id FROM schedules s JOIN schedule_runs r ON s.id=r.schedule AND s.next_at=r.due WHERE s.owner=? AND s.id=? AND s.cancelled=0 AND s.workflow<>'research' AND s.recurrence='once' AND s.last_result='failed' AND r.state='failed' AND r.manual_retry=0 AND r.dispatched_at IS NULL AND s.next_at>unixepoch()-86400").bind(owner,id).first<{id:number}>();
    requireInput(row,'Only a known pre-dispatch local failure within 24 hours can be retried once.');
    return mutation('One local retry queued. Consent, stop, quiet hours and budgets still apply.',
      db.prepare("UPDATE schedule_runs SET state='pending',manual_retry=1,lease_until=0,token=NULL WHERE owner=? AND id=? AND state='failed'").bind(owner,row.id),
      db.prepare("UPDATE schedules SET enabled=1,check_at=unixepoch(),last_result='retry queued' WHERE owner=? AND id=?").bind(owner,id));
  }
  requireInput(!args,'Use /proactive stop|resume|jobs|limit 0–8|retry ID.');
  const p=await db.prepare('SELECT enabled,stopped,daily_limit FROM notification_settings WHERE owner=?').bind(owner).first<{enabled:number;stopped:number;daily_limit:number}>();
  const used=await db.prepare("SELECT count(*) n FROM schedule_runs WHERE owner=? AND dispatched_at>=unixepoch()-unixepoch()%86400").bind(owner).first<{n:number}>();
  return {text:'Emergency stop '+(p?.stopped?'on':'off')+' · notification consent '+(p?.enabled?'on':'off')+' · dispatch reservations today '+used?.n+'/'+(p?.daily_limit??8)+'. Check /proactive jobs for outcomes.'};
}
