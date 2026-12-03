import { dateValue, mutation, numberIn, parts, requireInput, settings, type ExecutiveContext, type Task } from './common.ts';

export async function taskCommand(command:string,args:string,{db,lease}:ExecutiveContext){
  const {owner,memoryId}=lease;
  if(command==='/tasks'){
    const {title,values}=parts(args,['project','priority','page']);const state=title||'open';
    requireInput(['open','done','cancelled','all'].includes(state),'Use /tasks open|done|cancelled|all with optional | project=NAME | priority=high | page=1.');
    const page=numberIn(values.page??'1',1,100000);
    const rows=await db.prepare("SELECT * FROM executive_tasks WHERE owner=? AND (?='all' OR status=?) AND (?='' OR project=?) AND (?='' OR priority=?) ORDER BY id DESC LIMIT 16 OFFSET ?").bind(owner,state,state,values.project??'',values.project??'',values.priority??'',values.priority??'',(page-1)*15).all<Task>();
    return {text:rows.results.slice(0,15).map(t=>'#'+t.id+' '+t.title+' · '+t.status+' · '+t.priority+' · '+t.minutes+' min'+(t.due?' · due '+t.due:'')).join('\n')+(rows.results.length>15?'\nMore: add | page='+(page+1):'')||'No matching tasks.'};
  }
  if(command==='/reminder'){
    const m=/^(\d+) (.+)$/.exec(args);requireInput(m,'Use /reminder ID ISO_TIMESTAMP_WITH_OFFSET, pause or cancel.');
    const id=Number(m[1]);const task=await db.prepare("SELECT id FROM executive_tasks WHERE owner=? AND id=? AND status='open'").bind(owner,id).first();requireInput(task,'No open task with that ID.');
    if(['pause','cancel'].includes(m[2])){
      const existing=await db.prepare('SELECT task FROM task_reminders WHERE owner=? AND task=?').bind(owner,id).first();requireInput(existing,'No reminder exists for this task.');
      const state=m[2]==='pause'?'paused':'cancelled';return mutation('Reminder '+state+'.',db.prepare('UPDATE task_reminders SET state=? WHERE owner=? AND task=?').bind(state,owner,id));
    }
    requireInput(/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?(?:Z|[+-]\d\d:\d\d)$/.test(m[2]),'Include an explicit UTC offset or Z.');
    dateValue(m[2].slice(0,10));const due=Math.floor(Date.parse(m[2])/1000);requireInput(due>Date.now()/1000,'Reminder must have a valid future timestamp.');
    const zone=(await settings(db,owner)).timezone;
    return mutation('Reminder stored for '+new Date(due*1000).toISOString()+'. To authorize delivery, use /schedule task '+id+' and /notifications on.',db.prepare("INSERT OR REPLACE INTO task_reminders(owner,task,due_at,timezone,state,idempotency_key) VALUES(?,?,?,?,'pending',?)").bind(owner,id,due,zone,owner+'/'+id+'/'+due));
  }
  const action=/^(add|edit|done|cancel|show)\s+(.+)$/s.exec(args);requireInput(action,'Use /task add TITLE | minutes=30 | due=YYYY-MM-DD or /task show|done|cancel ID. Edit with /task edit ID | title=... .');
  const create=action[1]==='add';
  const {title,values}=parts(action[2],['title','project','description','priority','due','minutes','after','milestone']);
  const id=create?memoryId:numberIn(title,1,Number.MAX_SAFE_INTEGER);
  const old=create?null:await db.prepare('SELECT * FROM executive_tasks WHERE owner=? AND id=?').bind(owner,id).first<Task>();
  requireInput(create||old,'No task with that ID.');
  if(old && action[1]==='show')return {text:'#'+id+' '+old.title+'\n'+old.description+'\n'+[old.status,old.project,old.priority,old.minutes+' minutes','due '+(old.due||'unset'),'dependencies '+old.dependencies,'milestone '+(old.milestone??'none')].join(' · ')};
  if(old && ['done','cancel'].includes(action[1])){
    const status=action[1]==='done'?'done':'cancelled';
    requireInput(old.status==='open','Task already '+old.status+'.');
    return mutation('Task #'+id+' '+status+'.',db.prepare('UPDATE executive_tasks SET status=?,updated=unixepoch() WHERE owner=? AND id=?').bind(status,owner,id),db.prepare("UPDATE task_reminders SET state='cancelled' WHERE owner=? AND task=? AND state IN ('paused','pending')").bind(owner,id));
  }
  if(create){
    const n=await db.prepare("SELECT count(*) n FROM executive_tasks WHERE owner=? AND status='open'").bind(owner).first<{n:number}>();
    requireInput((n?.n??0)<60,'60 open tasks already exist. Complete or cancel one first.');
  }
  requireInput(!old||old.status==='open','Only open tasks can be edited.');
  const name=values.title??(old?old.title:title), project=values.project??old?.project??'',desc=values.description??old?.description??'';
  requireInput(name.length>0&&name.length<=160&&project.length<=80&&desc.length<=500,'Title 1–160, project up to 80 and description up to 500 characters.');
  const priority=values.priority??old?.priority??'normal';requireInput(['low','normal','high'].includes(priority),'Priority must be low, normal or high.');
  const due=values.due??old?.due??'';if(due)dateValue(due);
  const minutes=numberIn(values.minutes??String(old?.minutes??30),1,1440);
  const deps:number[]=values.after===undefined?JSON.parse(old?.dependencies??'[]'):values.after?values.after.split(',').map(v=>numberIn(v.trim(),1,Number.MAX_SAFE_INTEGER)):[];
  requireInput(deps.length<=8&&new Set(deps).size===deps.length&&!deps.includes(id),'Use at most eight distinct dependencies other than this task.');
  for(const dep of deps){
    const match=await db.prepare("WITH RECURSIVE chain(id) AS (SELECT id FROM executive_tasks WHERE owner=? AND id=? UNION SELECT j.value FROM chain JOIN executive_tasks t ON t.owner=? AND t.id=chain.id JOIN json_each(t.dependencies) j) SELECT count(*) n,coalesce(max(id=?),0) cycle FROM chain").bind(owner,dep,owner,id).first<{n:number;cycle:number}>();
    requireInput(match?.n&&!match.cycle,'Dependency missing or cyclic.');
  }
  const milestone=values.milestone===undefined?(old?.milestone??null):(values.milestone?numberIn(values.milestone,1,Number.MAX_SAFE_INTEGER):null);
  if(milestone!==null)requireInput(await db.prepare('SELECT s.id FROM milestones s JOIN memories m ON m.owner=s.owner AND m.id=s.goal WHERE s.owner=? AND s.id=? AND m.restricted=0 AND m.archived IS NULL AND (m.archive_after IS NULL OR m.archive_after>unixepoch())').bind(owner,milestone).first(),'Unknown milestone.');
  return mutation('Task #'+id+(create?' created.':' updated.'),db.prepare("INSERT INTO executive_tasks(owner,id,title,description,project,priority,status,due,minutes,dependencies,milestone,created,updated) VALUES(?,?,?,?,?,?,'open',?,?,?,?,unixepoch(),unixepoch()) ON CONFLICT(owner,id) DO UPDATE SET title=excluded.title,description=excluded.description,project=excluded.project,priority=excluded.priority,due=excluded.due,minutes=excluded.minutes,dependencies=excluded.dependencies,milestone=excluded.milestone,updated=unixepoch()").bind(owner,id,name,desc,project,priority,due,minutes,JSON.stringify(deps),milestone));
}
