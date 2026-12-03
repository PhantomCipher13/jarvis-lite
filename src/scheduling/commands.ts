import { clockMinute, following, timestamp, type Recurrence } from './time.ts';
import { mutation, numberIn, requireInput, settings, type ExecutiveContext } from '../executive/common.ts';
import { definition, validWorkflow } from './workflows.ts';

export async function schedulingCommand(command:string,args:string,{db,lease}:ExecutiveContext){
  const owner=lease.owner;
  if(command==='/notifications'){
    if(!args){
      const pref=await db.prepare('SELECT enabled,quiet_start,quiet_end FROM notification_settings WHERE owner=?').bind(owner).first<{enabled:number;quiet_start:number;quiet_end:number}>();
      const clock=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
      return {text:'Notifications '+(pref?.enabled?'on':'off')+' · quiet hours '+(pref&&pref.quiet_start!==pref.quiet_end?clock(pref.quiet_start)+'–'+clock(pref.quiet_end):'off')+'. Use /notifications on|off or /notifications quiet HH:MM-HH:MM.'};
    }
    if(args==='on'||args==='off')return mutation('Notifications '+args+'.',db.prepare('INSERT INTO notification_settings(owner,enabled) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET enabled=excluded.enabled').bind(owner,Number(args==='on')));
    const m=/^quiet (\S+)-(\S+)$/.exec(args);
    requireInput(m||args==='quiet off','Use /notifications quiet HH:MM-HH:MM or /notifications quiet off.');
    return mutation('Quiet hours saved in your planning timezone.',db.prepare('INSERT INTO notification_settings(owner,quiet_start,quiet_end) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET quiet_start=excluded.quiet_start,quiet_end=excluded.quiet_end').bind(owner,m?clockMinute(m[1]):0,m?clockMinute(m[2]):0));
  }
  if(command==='/schedules'){
    const page=numberIn(args||'1',1,100000);
    const rows=await db.prepare('SELECT id,workflow,next_at,enabled,cancelled,last_result FROM schedules WHERE owner=? ORDER BY id DESC LIMIT 15 OFFSET ?').bind(owner,(page-1)*15).all<{id:number;workflow:string;next_at:number;enabled:number;cancelled:number;last_result:string}>();
    return {text:rows.results.map(r=>'#'+r.id+' '+r.workflow+' · '+(r.cancelled?'cancelled':r.enabled?new Date(r.next_at*1000).toISOString():'inactive')+' · '+r.last_result).join('\n')||'No schedules on this page.'};
  }
  const control=/^(pause|resume|cancel|status|edit) (\d+)(?: (\S+))?$/.exec(args);
  if(control){
    const [,action,raw,time]=control,id=numberIn(raw,1,Number.MAX_SAFE_INTEGER);
    const row=await db.prepare('SELECT * FROM schedules WHERE owner=? AND id=?').bind(owner,id).first<{cancelled:number;enabled:number;workflow:string;last_result:string;next_at:number;anchor:number;timezone:string;recurrence:Recurrence}>();
    requireInput(row,'No schedule with that ID in your account.');
    if(action==='status'){
      const runs=await db.prepare('SELECT due,state,attempts,work_result FROM schedule_runs WHERE owner=? AND schedule=? ORDER BY due DESC LIMIT 5').bind(owner,id).all<{due:number;state:string;attempts:number;work_result:string}>();
      return {text:'Schedule #'+id+' · '+row.last_result+'\n'+runs.results.map(r=>new Date(r.due*1000).toISOString()+' · '+r.state+' · attempts '+r.attempts+(r.work_result?' · '+r.work_result:'')).join('\n')};
    }
    requireInput(!row.cancelled,'Schedule was cancelled.');
    if(action==='edit'){
      requireInput(row.workflow!=='deadline','Update the stored task reminder and link its new due time with /schedule task ID.');
      const next=timestamp(time||'');
      return mutation('Schedule time updated.',db.prepare("UPDATE schedules SET anchor=?,next_at=?,check_at=?,last_result='edited',updated=unixepoch() WHERE owner=? AND id=?").bind(next,next,next,owner,id));
    }
    requireInput(!time,'This control takes only an ID.');
    if(action==='resume'){
      if(!row.enabled){
        const active=await db.prepare('SELECT count(*) n FROM schedules WHERE owner=? AND enabled=1 AND cancelled=0').bind(owner).first<{n:number}>();
        requireInput((active?.n??0)<24,'Active schedule limit reached.');
      }
      const settled=await db.prepare("SELECT id FROM schedule_runs WHERE schedule=? AND due=? AND state IN ('sent','unknown','failed','missed','skipped','quota')").bind(id,row.next_at).first();
      if(settled){
        const next=following(row.anchor,row.timezone,row.recurrence,Math.max(row.next_at,Math.floor(Date.now()/1000)));
        requireInput(next!==null,'Edit the time before resuming this finished one-time occurrence.');
        return mutation('Recurring schedule resumed for its next occurrence.',db.prepare("UPDATE schedules SET enabled=1,next_at=?,check_at=?,last_result='resume',updated=unixepoch() WHERE owner=? AND id=?").bind(next,next,owner,id));
      }
    }
    return mutation('Schedule '+action+' recorded.',db.prepare('UPDATE schedules SET enabled=?,cancelled=?,last_result=?,updated=unixepoch() WHERE owner=? AND id=?').bind(Number(action==='resume'),Number(action==='cancel'),action,owner,id));
  }
  let workflow:string,input='',next:number,repeat='once';
  let zone=(await settings(db,owner)).timezone;
  const task=/^task (\d+)$/.exec(args);
  if(task){
    const reminder=await db.prepare("SELECT r.due_at,r.timezone FROM task_reminders r JOIN executive_tasks t ON t.owner=r.owner AND t.id=r.task WHERE r.owner=? AND r.task=? AND r.state='pending' AND t.status='open' AND r.due_at>unixepoch()").bind(owner,Number(task[1])).first<{due_at:number;timezone:string}>();
    requireInput(reminder,'Store a future /reminder for an open task first.');
    workflow='deadline';input=String(Number(task[1]));next=reminder.due_at;zone=reminder.timezone;
    requireInput(!await db.prepare("SELECT id FROM schedules WHERE owner=? AND workflow='deadline' AND input=? AND next_at=? AND cancelled=0 LIMIT 1").bind(owner,input,next).first(),'This deadline already has a schedule. Use /schedules.');
  }else{
    const m=/^(once|daily|weekly) (\S+) ([a-z]+)(?: (.+))?$/.exec(args);
    requireInput(m,'Use /schedule once|daily|weekly ISO_TIME WORKFLOW [TEXT], /schedule task ID, or /schedule pause|resume|cancel|status|edit ID.');
    [,repeat,,workflow]=m;input=(m[4]||'').trim();next=timestamp(m[2]);
    requireInput(definition(workflow)&&workflow!=='deadline','Unknown workflow. Use /schedule task ID for a deadline.');
    requireInput(validWorkflow(workflow,input),'Invalid workflow input. Research requires an explicitly supplied public query. Reminders require short non-sensitive text.');
  }
  const count=await db.prepare('SELECT count(*) n FROM schedules WHERE owner=? AND cancelled=0 AND enabled=1').bind(owner).first<{n:number}>();
  requireInput((count?.n??0)<24,'Active schedule limit reached.');
  return mutation('Schedule #'+lease.memoryId+' saved. Delivery requires /notifications on.',db.prepare('INSERT INTO schedules(id,owner,workflow,input,timezone,recurrence,anchor,next_at,check_at,created,updated) VALUES(?,?,?,?,?,?,?,?,?,unixepoch(),unixepoch())').bind(lease.memoryId,owner,workflow,input,zone,repeat,next,next,next));
}
