import { DAY_LIMIT, MINUTE_LIMIT, type Env } from '../config/env.ts';
import { execute } from '../core/execute.ts';
import { settings } from '../executive/common.ts';
import { limits } from '../intelligence/budget.ts';
import { Repository, type Lease, type Changes } from '../memory/repository.ts';
import { authenticateWeb } from './access.ts';
import { operation, requestKey, type Operation } from './input.ts';
import { asset } from './client.ts';

export const privateHeaders={
  'Cache-Control':'private, no-store',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Permissions-Policy':'microphone=(), camera=(), geolocation=()'
};
const json=(status:number,body:unknown)=>Response.json(body,{status,headers:privateHeaders});
const deny=(status:number,error:string)=>json(status,{error});

async function processOperation(op:Operation,lease:Lease,repo:Repository,env:Env,transport:typeof fetch):
  Promise<{data:unknown;changes?:Changes}> {
  const {owner}=lease;
  switch(op.kind){
    case 'history':{
      const enabled=!!(await repo.settings(owner)).history_enabled;
      return {data:{enabled,messages:enabled?await repo.history(owner):[]}};
    }
    case 'memory':{
      const rows=await repo.db.prepare(
        'SELECT id,category,text,confirmed FROM memories WHERE owner=? AND restricted=0 AND archived IS NULL '+
        'AND (archive_after IS NULL OR archive_after>unixepoch()) ORDER BY updated_at DESC,id DESC LIMIT 10 OFFSET ?')
        .bind(owner,(op.page-1)*10).all();
      return {data:{items:rows.results}};
    }
    case 'tasks':{
      const rows=await repo.db.prepare('SELECT id,title,status,priority,minutes,due,project FROM executive_tasks '+
        'WHERE owner=? ORDER BY id DESC LIMIT 15 OFFSET ?').bind(owner,(op.page-1)*15).all();
      return {data:{items:rows.results}};
    }
    case 'planning':{
      const plan=await repo.db.prepare('SELECT day,availability,summary,deferred_count FROM day_plans WHERE owner=?')
        .bind(owner).first();
      return {data:{settings:await settings(repo.db,owner),plan}};
    }
    case 'command':{
      const policy=limits(env);
      const result=await execute({channel:'web',text:op.text,limited:false,chat:op.chat},
        lease,repo,env,transport,policy,Date.now()+policy.milliseconds);
      return {data:{text:result.text,applied:!!result.changes?.writes?.length},changes:result.changes};
    }
  }
}

export async function web(request:Request,env:Env,transport:typeof fetch):Promise<Response>{
  const url=new URL(request.url);
  if(env.WEB_ENABLED!=='1'||url.origin!==env.WEB_ORIGIN)return deny(404,'unavailable');
  if(url.pathname==='/app'||url.pathname.startsWith('/app/')){
    if(url.search||request.method!=='GET'||!await authenticateWeb(request,env,transport))return deny(403,'forbidden');
    return asset(url.pathname,privateHeaders);
  }
  if(url.search||request.method!=='POST'||request.headers.get('origin')!==url.origin||
    request.headers.get('sec-fetch-site')!=='same-origin')return deny(403,'forbidden');
  const owner=await authenticateWeb(request,env,transport);
  if(!owner)return deny(403,'forbidden');
  const key=requestKey(request.headers);
  if(!key)return deny(400,'invalid_request_id');
  if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(request.headers.get('content-type')??'')||
    request.headers.has('content-encoding'))return deny(415,'json_required');
  const max=16*1024;
  if(!request.body||Number(request.headers.get('content-length'))>max)return deny(413,'invalid_size');
  const reader=request.body.getReader();
  const bytes=new Uint8Array(max);
  let used=0,op:Operation|undefined;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(value.length>max-used){await reader.cancel();return deny(413,'invalid_size')}
      bytes.set(value,used);used+=value.length;
    }
    const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used)));
    op=operation(url.pathname.slice('/api/v1/'.length),body);
  }catch{return deny(400,'invalid_body')}
  finally{reader.releaseLock()}
  if(!op)return deny(400,'invalid_operation');
  const repo=new Repository(env.DB);
  const claim=await repo.claimWeb(owner,key,MINUTE_LIMIT,DAY_LIMIT);
  if(claim.kind==='limited')return deny(429,'rate_limit');
  if(claim.kind!=='work')return deny(409,claim.kind);
  try{
    const {data,changes}=await processOperation(op,claim.lease,repo,env,transport);
    await repo.stage(claim.lease,'',changes);
    return json(200,data);
  }catch{
    await repo.release(claim.lease);
    return deny(503,'check_state_before_retry');
  }
}
