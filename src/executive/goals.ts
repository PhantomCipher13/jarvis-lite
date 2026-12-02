import { dateValue, mutation, numberIn, parts, requireInput, type ExecutiveContext } from './common.ts';
export async function goalCommand(command:string,args:string,{db,lease}:ExecutiveContext){
  const {owner,memoryId}=lease;
  const visible="m.owner=g.owner AND m.id=g.id AND m.archived IS NULL AND m.restricted=0 AND (m.archive_after IS NULL OR m.archive_after>unixepoch())";
  if(command==='/goals'){
    const page=numberIn(args||'1',1,100000);
    const rows=await db.prepare('SELECT g.id,m.text,g.target_date FROM executive_goals g JOIN memories m ON '+visible+' WHERE g.owner=? ORDER BY g.id DESC LIMIT 11 OFFSET ?').bind(owner,(page-1)*10).all<{id:number;text:string;target_date:string}>();
    return {text:rows.results.slice(0,10).map(g=>'#'+g.id+' '+g.text.slice(0,160)+' · '+(g.target_date||'no target date')).join('\n')+(rows.results.length>10?'\nMore: /goals '+(page+1):'')||'No active executive goals. Use /goal add TITLE or /goal link MEMORY_ID.'};
  }
  if(command==='/goal'){
    const {title,values}=parts(args,['due']);const action=/^(add|link|show|date) (.+)$/.exec(title);
    requireInput(action,'Use /goal add TITLE | due=YYYY-MM-DD, /goal link ID, /goal date ID | due=DATE, or /goal show ID.');
    const create=action[1]==='add';const id=create?memoryId:numberIn(action[2],1,Number.MAX_SAFE_INTEGER);
    if(!create)requireInput(await db.prepare("SELECT id FROM memories WHERE owner=? AND id=? AND category='goal' AND restricted=0 AND archived IS NULL AND (archive_after IS NULL OR archive_after>unixepoch())").bind(owner,id).first(),'No active accessible goal memory.');
    if(action[1]==='show'){
      const goal=await db.prepare('SELECT target_date FROM executive_goals WHERE owner=? AND id=?').bind(owner,id).first<{target_date:string}>();requireInput(goal,'Link the goal first.');
      const marks=await db.prepare("SELECT s.id,s.title,s.progress,s.target,count(t.id) tasks,coalesce(sum(t.status='done'),0) done FROM milestones s LEFT JOIN executive_tasks t ON t.owner=s.owner AND t.milestone=s.id WHERE s.owner=? AND s.goal=? GROUP BY s.id ORDER BY s.id LIMIT 20").bind(owner,id).all<{id:number;title:string;progress:number;target:number;done:number;tasks:number}>();
      return {text:'Goal #'+id+' · target '+(goal.target_date||'unset')+'\n'+(marks.results.map(m=>'#'+m.id+' '+m.title+' · recorded '+m.progress+'/'+m.target+' · linked tasks '+m.done+'/'+m.tasks+' done').join('\n')||'No milestones recorded.')};
    }
    const due=values.due?dateValue(values.due):'';requireInput(action[2].length<=160,'Goal title limit is 160 characters.');
    const reply=mutation('Goal #'+id+(create?' created.':' linked or updated.'),db.prepare('INSERT INTO executive_goals(owner,id,target_date) VALUES(?,?,?) ON CONFLICT(owner,id) DO UPDATE SET target_date=coalesce(?,target_date)').bind(owner,id,due,values.due===undefined?null:due));
    if(create)reply.changes!.memory={op:'save',category:'goal',text:action[2]};
    return reply;
  }
  const {title,values}=parts(args,['target']);const action=/^(add|progress) (\d+) (.+)$/.exec(title);requireInput(action,'Use /milestone add GOAL_ID TITLE | target=NUMBER or /milestone progress ID NUMBER.');
  const id=numberIn(action[2],1,Number.MAX_SAFE_INTEGER);
  if(action[1]==='progress'){
    const row=await db.prepare('SELECT s.target FROM milestones s JOIN executive_goals g ON g.owner=s.owner AND g.id=s.goal JOIN memories m ON '+visible+' WHERE s.owner=? AND s.id=?').bind(owner,id).first<{target:number}>();requireInput(row,'Unknown active milestone.');
    const n=numberIn(action[3],0,row.target);return mutation('Recorded milestone progress '+n+'/'+row.target+'.',db.prepare('UPDATE milestones SET progress=? WHERE owner=? AND id=?').bind(n,owner,id));
  }
  requireInput(await db.prepare('SELECT g.id FROM executive_goals g JOIN memories m ON '+visible+' WHERE g.owner=? AND g.id=?').bind(owner,id).first(),'Unknown active goal.');
  const count=await db.prepare('SELECT count(*) n FROM milestones WHERE owner=? AND goal=?').bind(owner,id).first<{n:number}>();
  requireInput((count?.n??0)<20&&action[3].length<=160,'Maximum 20 milestones per goal and 160 characters per title.');
  return mutation('Milestone #'+memoryId+' created.',db.prepare('INSERT INTO milestones(owner,id,goal,title,target) VALUES(?,?,?,?,?)').bind(owner,memoryId,id,action[3],numberIn(values.target??'1',1,100000)));
}
