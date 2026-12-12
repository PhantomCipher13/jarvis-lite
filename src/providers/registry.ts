import { DEFAULT_MODEL,type Env } from '../config/env.ts';
import type { ExecutionBudget } from '../intelligence/budget.ts';
import { GeminiProvider } from './gemini.ts';
import { ProviderError,TemporaryModelError,type AIProvider,type AIRequest } from './types.ts';
import { neuronReservation,publicEnvelope,WORKERS_MODEL,workersProvider } from './workers.ts';

type Name='gemini'|'workers-ai';
interface Health {provider:string;cooldown_until:number;probe_until:number;latency_ms:number}
interface Candidate {id:Name;adapter:AIProvider;request:AIRequest;units:number}
export function retryDelay(attempt:number,random=Math.random()){
  return Math.round(Math.min(1600,200*2**Math.min(3,Math.max(0,attempt)))*(0.5+Math.max(0,Math.min(1,random))/2));
}
export class ModelRegistry implements AIProvider {
  readonly env:Env;
  readonly budget:ExecutionBudget;
  readonly order:Name[];
  readonly adapters:Partial<Record<Name,AIProvider>>={};
  constructor(env:Env,budget:ExecutionBudget,fetcher:typeof fetch){
    this.env=env;this.budget=budget;
    const primary=env.PRIMARY_INFERENCE??'gemini',secondary=env.SECONDARY_INFERENCE??'none';
    this.order=[...new Set([primary,secondary])].filter((p):p is Name=>p==='gemini'||p==='workers-ai');
    const configuredTimeout=env.GEMINI_TIMEOUT_MS;
    const timeoutMs=configuredTimeout===undefined?12000:/^\d+$/.test(configuredTimeout)&&Number.isSafeInteger(Number(configuredTimeout))
      ?Math.min(Number(configuredTimeout),budget.limits.milliseconds):0;
    if(env.GEMINI_API_KEY)this.adapters.gemini=new GeminiProvider(env.GEMINI_API_KEY,env.GEMINI_MODEL||DEFAULT_MODEL,fetcher,{timeoutMs,deadline:budget.deadline});
    if(env.WORKERS_INFERENCE_ENABLED==='1'&&env.AI)this.adapters['workers-ai']=workersProvider(env.AI,budget.deadline);
  }
  get enabled(){return this.order.some(id=>this.adapters[id]);}
  async consent(){return !!await this.env.DB.prepare('SELECT 1 FROM inference_consent WHERE owner=?').bind(this.budget.lease.owner).first();}
  async settings(args:string){
    const db=this.env.DB,owner=this.budget.lease.owner;
    if(args==='off')return {text:'Workers AI inference permission revoked.',changes:{writes:[db.prepare('DELETE FROM inference_consent WHERE owner=?').bind(owner)]}};
    if(args==='on'){
      if(!this.order.includes('workers-ai')||!this.adapters['workers-ai'])return {text:'Workers AI inference is disabled. The operator must confirm Free eligibility and configure the binding first.'};
      return {text:'Workers AI authorized for isolated public questions. Use /providers off to revoke.',changes:{writes:[db.prepare('INSERT OR IGNORE INTO inference_consent(owner) VALUES(?)').bind(owner)]}};
    }
    const health=(await db.prepare('SELECT * FROM model_health').all<Health>()).results;
    const grant=await this.consent();
    return {text:['Inference preference: '+(this.order.join(' then ')||'disabled'),...this.order.map(id=>{
      const h=health.find(row=>row.provider===id);
      return id+' · '+(id==='gemini'?(this.env.GEMINI_MODEL||DEFAULT_MODEL)+' · authorized reasoning and review':WORKERS_MODEL+' · isolated public text')+
        ' · '+(!this.adapters[id]?'unconfigured':id==='workers-ai'&&!grant?'owner consent off':h&&h.cooldown_until>Date.now()/1000?'cooling down':h&&h.probe_until>Date.now()/1000?'recovery check in progress':'configured');
    }),'Use /providers on to allow eligible standalone public questions to Cloudflare. History, memory, Calendar, jobs and public voice inference stay on their existing permission paths. /providers off revokes this grant.'].join('\n')};
  }
  async generateResponse(request:AIRequest){
    const {budget,env}=this;
    let portable=publicEnvelope(request);
    const health=(await env.DB.prepare('SELECT * FROM model_health').all<Health>()).results;
    const workersEnabled=!!portable&&!!this.adapters['workers-ai']&&this.order.includes('workers-ai')&&await this.consent();
    let unitsLeft=0,tokenHeadroom=Infinity;
    if(workersEnabled&&portable){
      const usage=await env.DB.prepare(`SELECT
        coalesce(sum(CASE WHEN owner=? THEN output_tokens ELSE 0 END),0) AS tokens,
        coalesce(sum(CASE WHEN provider='workers-ai' THEN units ELSE 0 END),0) AS units
        FROM provider_usage WHERE created_at>=unixepoch('now','start of day')`).bind(budget.lease.owner).first<{tokens:number;units:number}>();
      const remaining=budget.limits.tokens-(usage?.tokens??0);
      tokenHeadroom=remaining;
      unitsLeft=1800-(usage?.units??0);
      if(remaining<1)portable=undefined;
      else portable={...portable,maxOutputTokens:Math.min(portable.maxOutputTokens??800,remaining,budget.limits.perCall)};
    }
    const candidates:Candidate[]=[];
    for(const id of this.order){
      const adapter=this.adapters[id];if(!adapter)continue;
      const h=health.find(r=>r.provider===id);
      if(h&&Math.max(h.cooldown_until,h.probe_until)>Date.now()/1000)continue;
      if(id==='workers-ai'&&(!portable||!workersEnabled||neuronReservation(portable)>unitsLeft))continue;
      const body=id==='workers-ai'?portable!:request;
      candidates.push({id,adapter,request:body,units:id==='workers-ai'?neuronReservation(body):0});
    }
    if(!candidates.length){
      budget.trace.providerFailure=true;
      if(workersEnabled&&(!portable||neuronReservation(portable)>unitsLeft)){budget.trace.budgetBlocked=true;throw new ProviderError('Local provider budget reached. Check /usage.');}
      throw new ProviderError('No authorized inference provider is available for this request. Check /providers and retry after cooldown. Local commands remain available.');
    }
    // Prefer the configured reasoning model for standard requests. For small
    // public questions use observed latency only when both routes have samples.
    if(candidates.length===2){
      const elapsed=(id:Name)=>health.find(h=>h.provider===id)?.latency_ms??0;
      const [firstMs,nextMs]=candidates.map(c=>elapsed(c.id));
      const timeLeft=budget.deadline-Date.now();
      const fits=(c:Candidate)=>Math.min(c.request.maxOutputTokens??1200,budget.limits.perCall)<=tokenHeadroom;
      const faster=firstMs>0&&nextMs>0&&nextMs*1.25<firstMs&&(request.complexity==='routine'||firstMs>=timeLeft&&nextMs<timeLeft);
      if(fits(candidates[1])&&(!fits(candidates[0])||faster))candidates.reverse();
    }
    const first=candidates[0];
    const run=async(c:Candidate)=>{
      const h=health.find(row=>row.provider===c.id);
      if(h?.cooldown_until){
        const lockSeconds=Math.max(1,Math.ceil((budget.deadline-Date.now())/1000)+1);
        const lock=await env.DB.prepare('UPDATE model_health SET probe_until=unixepoch()+? WHERE provider=? AND cooldown_until<=unixepoch() AND probe_until<=unixepoch()').bind(lockSeconds,c.id).run();
        if(!lock.meta.changes)throw new ProviderError('Provider recovery check is already in progress.');
      }
      const start=Date.now();
      const text=await budget.infer(c.id,c.adapter,c.request,c.units);
      await env.DB.prepare(`INSERT INTO model_health(provider,latency_ms) VALUES(?,?) ON CONFLICT(provider) DO UPDATE SET
        latency_ms=CASE WHEN latency_ms>0 THEN (3*latency_ms+excluded.latency_ms)/4 ELSE excluded.latency_ms END,
        cooldown_until=0,probe_until=0 WHERE cooldown_until<=unixepoch()`).bind(c.id,Date.now()-start).run();
      return text;
    };
    const cool=(id:Name,e:TemporaryModelError)=>env.DB.prepare(`INSERT INTO model_health(provider,cooldown_until) VALUES(?,unixepoch()+?)
      ON CONFLICT(provider) DO UPDATE SET cooldown_until=max(cooldown_until,excluded.cooldown_until),probe_until=0`).bind(id,e.cooldownSeconds).run();
    try{return await run(first);}catch(error){
      if(!(error instanceof TemporaryModelError))throw error;
      const recovering=health.some(h=>h.provider===first.id&&h.cooldown_until>0);
      const next=candidates[1]??(error.retrySame&&!recovering?first:undefined);
      if(next!==first)await cool(first.id,error);
      if(!next||budget.trace.modelRetried||request.purpose==='classification'||budget.deadline-Date.now()<1000){
        if(next===first)await cool(first.id,error);throw error;
      }
      if(next===first){
        const delay=retryDelay(budget.trace.modelAttempts-1);
        if(budget.deadline-Date.now()<delay+1000){await cool(first.id,error);throw error;}
        await new Promise(resolve=>setTimeout(resolve,delay));
        if(budget.deadline-Date.now()<1000){await cool(first.id,error);throw error;}
      }
      const before=budget.trace.modelAttempts;
      try{return await run(next);}catch(second){
        if(second instanceof TemporaryModelError)await cool(next.id,second);
        if(before===budget.trace.modelAttempts&&budget.trace.budgetBlocked){if(next===first)await cool(first.id,error);throw error;}
        throw second;
      }finally{if(budget.trace.modelAttempts>before)budget.trace.modelRetried=true;}
    }
  }
}
