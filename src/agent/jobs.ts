import { fingerprint } from '../intelligence/assignment.ts';
import { looksSensitive } from '../security/input.ts';
import type { Changes, Lease, Repository } from '../memory/repository.ts';
import type { AIProvider } from '../providers/types.ts';
import type { ResearchProvider } from '../research/provider.ts';
import { policy, tools, validStep, type Step } from './tools.ts';

interface Job {id:number;steps:string;cursor:number;state:string;expires:number;attempts:number;lease_until:number;results:string;reason:string}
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
  if(!['/job','/jobs','/run','/approve','/canceljob'].includes(command))return;
  const db=repo.db, owner=lease.owner;
  if(command==='/jobs'){
    if(/^\d+$/.test(args)){
      const job=await db.prepare('SELECT objective,state,cursor,results,reason FROM executive_jobs WHERE owner=? AND id=?').bind(owner,Number(args)).first<Job&{objective:string}>();
      if(!job)return {text:'No such job in your account.'};
      const recorded=JSON.parse(job.results) as {tool:string;status:string;summary:string}[];
      return {text:[job.objective,job.state,job.reason,...recorded.map(r=>r.tool+' · '+r.status+' · '+r.summary)].filter(Boolean).join('\n')};
    }
    const rows=await db.prepare('SELECT id,state,cursor,json_array_length(steps) n,reason FROM executive_jobs WHERE owner=? ORDER BY id DESC LIMIT 20').bind(owner).all<Job&{n:number}>();
    return {text:rows.results.map(j=>'#'+j.id+' '+j.state+' · '+j.cursor+'/'+j.n+' '+j.reason).join('\n')||'No saved jobs. Use /job OBJECTIVE.'};
  }
  if(command==='/job'){
    if(!args.trim()||args.length>320||looksSensitive(args))return {text:'Use /job followed by a non-sensitive objective of up to 320 characters.'};
    const {steps,method}=await plan(args,ai);
    if(!steps.every(validStep))return {text:'Invalid tool input. No job created.'};
    return {text:method+' · job #'+lease.memoryId+' proposed:\n'+steps.map((s,i)=>(i+1)+'. '+s.tool+' · '+s.input).join('\n')+'\nUse /run '+lease.memoryId+' for one step.',changes:{writes:[db.prepare("INSERT INTO executive_jobs(owner,id,objective,steps,state,expires) VALUES(?,?,?,?,'pending',?)").bind(owner,lease.memoryId,args,JSON.stringify(steps),now()+86400)]}};
  }
  const match=/^(\d+)(?: ([a-f0-9]{64}))?$/.exec(args);
  if(!match)return {text:'Use a job ID. Approval also needs the exact action hash.'};
  const id=Number(match[1]);
  const row=await db.prepare('SELECT * FROM executive_jobs WHERE owner=? AND id=?').bind(owner,id).first<Job>();
  if(!row)return {text:'No such job in your account.'};
  if(['completed','cancelled','failed','partially completed'].includes(row.state))return {text:'Job is '+row.state+'. '+row.reason};
  const stop=(state:string,reason:string)=>({text:reason,changes:{writes:[
    db.prepare('UPDATE executive_jobs SET state=?,reason=?,token=NULL,lease_until=0 WHERE owner=? AND id=?').bind(state,reason,owner,id),
    db.prepare('DELETE FROM action_approvals WHERE owner=? AND job=?').bind(owner,id)]}});
  if(command==='/canceljob')return stop('cancelled','Job cancelled. Completed steps remain recorded.');
  if(row.expires<=now())return stop(row.cursor?'partially completed':'failed','Job deadline expired.');
  const steps:Step[]=JSON.parse(row.steps), step=steps[row.cursor];
  if(!validStep(step))return stop('failed','Invalid stored action.');
  if(row.state==='running' && row.lease_until>now())return {text:'This job step is already running.'};
  if(row.state==='running' && (row.attempts>=2||tools[step.tool].retry==='never'))return stop('partially completed','Interrupted attempt. Its result is unknown. No automatic replay.');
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
    output=await Promise.race([tool.run(step.input,{db,lease,owner,research}),new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(Error('deadline')),tool.timeoutMs);
    })]);
  }catch{return stop(row.cursor?'partially completed':'failed','Tool unavailable or execution budget reached. No successful result was recorded.');}
  finally{clearTimeout(timer);}
  const partial=step.tool==='research.public' && /excerpts only|no usable sources/i.test(output.text);
  const state=partial?'partially completed':row.cursor+1===steps.length?'completed':'pending';
  const results=[...JSON.parse(row.results),{tool:step.tool,status:partial?'partial':'completed',summary:output.text.slice(0,600)}];
  writes.push(db.prepare('UPDATE executive_jobs SET results=?,state=?,cursor=cursor+1,attempts=0,token=NULL,lease_until=0 WHERE owner=? AND id=? AND token=?').bind(JSON.stringify(results),state,owner,id,token));
  return {text:output.text+'\nJob #'+id+' · '+state+(state==='pending'?' · /run '+id:''),changes:{...output.changes,writes:[...writes,...(output.changes?.writes??[])]}};
}
