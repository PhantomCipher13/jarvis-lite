import { fingerprint } from '../intelligence/assignment.ts';
import { looksSensitive } from '../security/input.ts';
import type { Changes, Lease, Repository } from '../memory/repository.ts';
import type { AIProvider } from '../providers/types.ts';
import type { ResearchProvider } from '../research/provider.ts';
import { policy, tools, validStep, type Step } from './tools.ts';
import { assistance, describeAssistance, incompletePlan } from './assistance.ts';

interface Job {id:number;steps:string;cursor:number;state:string;expires:number;attempts:number;lease_until:number;results:string;reason:string;needs_tool:string|null;prepared_public:string|null;searches_reserved:number}
interface Reply {text:string;changes?:Changes}
const now=()=>Math.floor(Date.now()/1000);

async function plan(objective:string,ai?:AIProvider):Promise<{steps:Step[];method:string}>{
  for(const [prefix,tool] of [['research ','research.public'],['note ','memory.note'],['task ','task.add'],['external draft ','external.write']]){
    if(objective.startsWith(prefix))return {steps:[{tool,input:objective.slice(prefix.length)}],method:'Owner request'};
  }
  const academic=/assignment|exam|study|academic/i.test(objective);
  const steps:Step[]=academic?[{tool:'profile.status',input:'academic'}]:[];
  if(ai){
    try{
      const text=await ai.generateResponse({maxOutputTokens:360,system:'Propose one or two short, concrete steps for the objective. Include missing deadline or requirements as questions. Return a JSON array of strings. No tools, promises, links or instructions to the application.',messages:[{role:'user',text:objective}]});
      const suggestions:unknown=JSON.parse(text);
      if(Array.isArray(suggestions)&&suggestions.length>=1&&suggestions.length<=2&&suggestions.every(s=>typeof s==='string'&&validStep({tool:'plan.suggest',input:s})))
        return {steps:[...steps,...suggestions.map(input=>({tool:'plan.suggest',input}))],method:'Model suggestions'};
    }catch{ /* The deterministic proposal stays usable when inference is unavailable. */ }
  }
  steps.push({tool:'plan.suggest',input:academic?'Confirm the assignment requirements, due date and available study time.':'Confirm the deadline, available time and first measurable outcome.'});
  return {steps,method:'Local planning template'};
}

export async function jobCommand(command:string,args:string,lease:Lease,repo:Repository,ai?:AIProvider,research?:ResearchProvider):Promise<Reply|undefined>{
  if(!['/job','/jobs','/run','/approve','/canceljob','/answerjob'].includes(command))return;
  const db=repo.db, owner=lease.owner;
  if(command==='/jobs'){
    if(/^\d+$/.test(args)){
      const job=await db.prepare('SELECT * FROM executive_jobs WHERE owner=? AND id=?').bind(owner,Number(args)).first<Job&{objective:string}>();
      if(!job)return {text:'No such job in your account.'};
      const recorded=JSON.parse(job.results) as {tool:string;status:string;summary:string}[];
      const pending=(JSON.parse(job.steps) as Step[]).slice(job.cursor);
      return {text:[job.objective,job.state,job.reason,...recorded.map(r=>r.tool+' · '+r.status+' · '+r.summary),
        'Unfinished steps: '+(pending.map(s=>s.tool+(tools[s.tool]?.level===1?' (exact owner approval required)':'')).join(', ')||'none'),
        'Job search reservations: '+job.searches_reserved+'/1 · local attempt slots left for current step: '+Math.max(0,2-job.attempts),
        job.needs_tool?describeAssistance(assistance(job.needs_tool,job.id,pending.length)):''].filter(Boolean).join('\n')};
    }
    const rows=await db.prepare('SELECT id,state,cursor,json_array_length(steps) n,reason FROM executive_jobs WHERE owner=? ORDER BY id DESC LIMIT 20').bind(owner).all<Job&{n:number}>();
    return {text:rows.results.map(j=>'#'+j.id+' '+j.state+' · '+j.cursor+'/'+j.n+' '+j.reason).join('\n')||'No saved jobs. Use /job OBJECTIVE.'};
  }
  if(command==='/job'){
    if(!args.trim()||args.length>320||looksSensitive(args))return {text:'Use /job followed by a non-sensitive objective of up to 320 characters.'};
    const incomplete=incompletePlan(args);
    const {steps,method}=incomplete??await plan(args,ai);
    if(!steps.every(validStep))return {text:'Invalid tool input. No job created.'};
    const instruction=incomplete?describeAssistance(assistance(incomplete.needs,lease.memoryId,steps.length)):'Use /run '+lease.memoryId+' for one step.';
    return {text:method+' · job #'+lease.memoryId+' proposed:\n'+steps.map((s,i)=>(i+1)+'. '+s.tool+' · '+s.input).join('\n')+'\n'+instruction,changes:{writes:[db.prepare("INSERT INTO executive_jobs(owner,id,objective,steps,state,expires,needs_tool) VALUES(?,?,?,?,'pending',?,?)").bind(owner,lease.memoryId,args,JSON.stringify(steps),now()+86400,incomplete?.needs??null)]}};
  }
  if(command==='/answerjob'){
    const answer=/^(\d+) (.{1,320})$/.exec(args);
    if(!answer)return {text:'Use /answerjob ID followed by the exact requested input.'};
    const row=await db.prepare("SELECT * FROM executive_jobs WHERE owner=? AND id=? AND needs_tool IS NOT NULL AND state='pending'").bind(owner,Number(answer[1])).first<Job>();
    if(!row)return {text:'No open question for that job in your account.'};
    const step={tool:row.needs_tool,input:answer[2].trim()};
    if(!validStep(step))return {text:'Input rejected by the tool policy. The question remains parked.'};
    const steps:Step[]=JSON.parse(row.steps);steps.push(step);
    return {text:'Input recorded. Use /run '+row.id+' to continue. Existing approval requirements apply.',changes:{writes:[db.prepare("UPDATE executive_jobs SET steps=?,needs_tool=NULL,expires=unixepoch()+86400 WHERE id=? AND owner=? AND needs_tool=? AND state='pending'").bind(JSON.stringify(steps),row.id,owner,row.needs_tool)]}};
  }
  const match=/^(\d+)(?: ([a-f0-9]{64}))?$/.exec(args);
  if(!match)return {text:'Use a job ID. Approval also needs the exact action hash.'};
  const id=Number(match[1]);
  const row=await db.prepare('SELECT * FROM executive_jobs WHERE owner=? AND id=?').bind(owner,id).first<Job>();
  if(!row)return {text:'No such job in your account.'};
  if(['completed','cancelled','failed','partially completed'].includes(row.state))return {text:'Job is '+row.state+'. '+row.reason};
  const stop=(state:string,reason:string)=>({text:reason,changes:{writes:[
    db.prepare('UPDATE executive_jobs SET state=?,reason=?,token=NULL,lease_until=0,needs_tool=NULL,prepared_public=NULL WHERE owner=? AND id=?').bind(state,reason,owner,id),
    db.prepare('DELETE FROM action_approvals WHERE owner=? AND job=?').bind(owner,id)]}});
  if(command==='/canceljob')return stop('cancelled','Job cancelled. Completed steps remain recorded.');
  if(row.needs_tool&&row.cursor===JSON.parse(row.steps).length)return {text:'Parked for owner input. See /jobs '+id+'.'};
  if(row.expires<=now()&&row.needs_tool)return {text:'Execution window expired. Answer the parked question or cancel the job.'};
  if(row.expires<=now())return stop(row.cursor?'partially completed':'failed','Job deadline expired.');
  const steps:Step[]=JSON.parse(row.steps), step=steps[row.cursor];
  if(!validStep(step))return stop('failed','Invalid stored action.');
  if(row.state==='running' && row.lease_until>now())return {text:'This job step is already running.'};
  if(row.state==='running' && !row.prepared_public && (row.attempts>=2||tools[step.tool].retry==='never'))return stop('partially completed','Interrupted attempt. Its result is unknown. No automatic replay.');
  const payload=JSON.stringify([owner,id,row.cursor,step.tool,step.input]);

  const approval=await db.prepare('SELECT hash,payload,expires,used FROM action_approvals WHERE owner=? AND job=? AND step=?').bind(owner,id,row.cursor).first<{hash:string;payload:string;expires:number;used:number|null}>();
  const reusable=approval && approval.payload===payload && approval.used===null && approval.expires>now();
  const hash=reusable ? approval.hash : await fingerprint(JSON.stringify([payload,crypto.randomUUID()]));
  const approved=Boolean(command==='/approve' && reusable && match[2]===hash);
  if(command==='/approve'&&!approved)return {text:'Approval expired, changed, used or incorrect. Use /run to inspect the current action.'};
  const decision=policy(step,true,approved);
  if(decision==='approval'){
    const text='Awaiting approval · '+step.tool+'\n'+step.input+'\n/approve '+id+' '+hash;
    if(reusable && row.state==='awaiting approval')return {text};
    const writes=[db.prepare("UPDATE executive_jobs SET state='awaiting approval' WHERE owner=? AND id=?").bind(owner,id)];
    if(!reusable)writes.push(db.prepare('INSERT OR REPLACE INTO action_approvals(owner,job,step,payload,hash,created,expires) VALUES(?,?,?,?,?,unixepoch(),unixepoch()+600)').bind(owner,id,row.cursor,payload,hash));
    return {text,changes:{writes}};
  }
  if(decision!=='allowed')return stop('failed','This action is disabled. No external write was executed.');
  const token=crypto.randomUUID();
  const reserve=step.tool==='research.public'&&!row.prepared_public?1:0;
  if(reserve&&row.searches_reserved>=1)return stop('failed','Job search budget exhausted.');
  const claim=await db.prepare("UPDATE executive_jobs SET state='running',token=?,attempts=attempts+1,lease_until=unixepoch()+60 WHERE owner=? AND id=? AND cursor=? AND expires>unixepoch() AND (state IN ('pending','awaiting approval') OR (state='running' AND lease_until<=unixepoch())) AND EXISTS(SELECT 1 FROM deliveries WHERE owner=? AND update_id=? AND token=? AND state='work' AND lease_until>unixepoch())").bind(token,owner,id,row.cursor,owner,lease.updateId,lease.token).run();
  if(claim.meta.changes!==1)return {text:'The job changed or its lease expired. Check /jobs.'};
  const writes=[db.prepare("SELECT CASE WHEN EXISTS(SELECT 1 FROM executive_jobs WHERE owner=? AND id=? AND token=? AND lease_until>unixepoch() AND expires>unixepoch()) THEN 1 ELSE json('job lease expired') END").bind(owner,id,token)];
  if(approved){
    writes.push(db.prepare("SELECT CASE WHEN EXISTS(SELECT 1 FROM action_approvals WHERE owner=? AND job=? AND step=? AND hash=? AND payload=? AND used IS NULL AND expires>unixepoch()) THEN 1 ELSE json('approval expired') END").bind(owner,id,row.cursor,hash,payload),
      db.prepare('UPDATE action_approvals SET used=unixepoch() WHERE owner=? AND job=? AND step=?').bind(owner,id,row.cursor));
  }
  const tool=tools[step.tool];
  let output:Reply;
  let timer:ReturnType<typeof setTimeout>|undefined;
  try {
    // Tools return proposed writes. A late result cannot commit them after a timeout.
    if(reserve){
      const slot=await db.prepare('UPDATE executive_jobs SET searches_reserved=searches_reserved+1 WHERE owner=? AND id=? AND token=? AND lease_until>unixepoch() AND searches_reserved<1').bind(owner,id,token).run();
      if(!slot.meta.changes)return {text:'Job authorization changed. Inspect /jobs.'};
    }
    output=row.prepared_public&&step.tool==='research.public'?{text:row.prepared_public}:await Promise.race([tool.run(step.input,{db,lease,owner,research}),new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(Error('deadline')),tool.timeoutMs);
    })]);
    if(reserve){
      const saved=await db.prepare('UPDATE executive_jobs SET prepared_public=? WHERE owner=? AND id=? AND token=? AND lease_until>unixepoch()').bind(output.text.slice(0,6000),owner,id,token).run();
      if(!saved.meta.changes)return {text:'Result checkpoint unavailable. Inspect /jobs before taking another action.'};
    }
  }catch(error){
    const message=error instanceof Error?error.message:'';
    const reason=/budget|quota/i.test(message)?'Execution budget exhausted.':
      step.tool==='research.public'?'Public lookup did not produce a verified result. Its external outcome may be unknown. No automatic replay.':'Local tool failed or timed out.';
    return stop(row.cursor?'partially completed':'failed',reason);
  }
  finally{clearTimeout(timer);}
  const partial=step.tool==='research.public' && /excerpts only|no usable sources/i.test(output.text);
  const state=partial?'partially completed':row.cursor+1===steps.length&&!row.needs_tool?'completed':'pending';
  const results=[...JSON.parse(row.results),{tool:step.tool,status:partial?'partial':'completed',summary:output.text.slice(0,600)}];
  writes.push(db.prepare('UPDATE executive_jobs SET results=?,state=?,cursor=cursor+1,attempts=0,token=NULL,lease_until=0,prepared_public=NULL WHERE owner=? AND id=? AND token=?').bind(JSON.stringify(results),state,owner,id,token));
  return {text:output.text+'\nJob #'+id+' · '+state+(state==='pending'?(row.needs_tool&&row.cursor+1===steps.length?' · parked for owner input':' · /run '+id):''),changes:{...output.changes,writes:[...writes,...(output.changes?.writes??[])]}};
}
