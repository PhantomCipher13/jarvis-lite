import type { Env } from '../config/env.ts';
import type { Database, Lease } from '../memory/repository.ts';
import { ProviderError, TemporaryModelError, type AIRequest, type AIProvider } from '../providers/types.ts';
import type { ResearchProvider } from '../research/provider.ts';

import { Execution } from './runtime.ts';

function limit(value: string | undefined, fallback: number, max: number): number {
  if (value === undefined || value === '') return fallback;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) return 0;
  return Math.min(Number(value), max);
}

export function limits(env: Partial<Env>) {
  return {
    models: limit(env.MAX_MODEL_CALLS_PER_DAY, 40, 1000),
    searches: limit(env.MAX_SEARCHES_PER_DAY, 10, 100),
    tokens: limit(env.MAX_OUTPUT_TOKENS_PER_DAY, 24000, 1000000),
    perCall: limit(env.MAX_OUTPUT_TOKENS_PER_CALL, 1200, 2400),
    operations: limit(env.MAX_EXTERNAL_CALLS_PER_UPDATE, 3, 4),
    milliseconds: limit(env.MAX_EXECUTION_MS, 24000, 45000),
    cacheSeconds: limit(env.RESEARCH_CACHE_SECONDS, 0, 86400),
  };
}
type Limits = ReturnType<typeof limits>;

export class ExecutionBudget {
  readonly trace = new Execution();
  readonly db: Database;
  readonly lease: Lease;
  readonly limits: Limits;
  readonly deadline: number;
  constructor(db: Database, lease: Lease, config: Limits) {
    this.db = db;
    this.lease = lease;
    this.limits = config;
    this.deadline = Date.now() + config.milliseconds;
  }

  // Both providers use this fetcher. The combined signal covers response body reads.
  fetcher(fetcher: typeof fetch): typeof fetch {
    return (input, init) => {
      const remaining = this.deadline - Date.now();
      if (remaining <= 0) this.trace.budgetBlocked = true;
      if (remaining <= 0) throw new ProviderError('Execution time budget reached. Try a narrower question.');
      const timer = AbortSignal.timeout(remaining);
      if (new URL(String(input)).hostname === 'api.tavily.com') this.trace.searchAttempted = true;
      return fetcher(input, { ...init, signal: init?.signal ? AbortSignal.any([timer, init.signal]) : timer }).catch(error => {
        if (timer.aborted) this.trace.budgetBlocked = true;
        throw error;
      });
    };
  }

  private async reserve(kind: 'model' | 'search', tokens: number, saveAnswer = false, provider='tavily', units=0) {
    if (Date.now() >= this.deadline) throw new ProviderError('Execution time budget reached.');
    const { owner, updateId, token } = this.lease;
    const now = Math.floor(Date.now() / 1000);
    const day = now - now % 86400;
    const cap = kind === 'model' ? this.limits.models : this.limits.searches;
    const row = await this.db.prepare(`INSERT INTO provider_usage (owner,update_id,created_at,kind,output_tokens,provider,units,outcome)
      SELECT ?,?,?,?,?,?,?,'reserved' WHERE EXISTS
        (SELECT 1 FROM deliveries WHERE owner=? AND update_id=? AND token=? AND state='work' AND lease_until>?)
      AND (SELECT count(*) FROM provider_usage WHERE owner=? AND update_id=?) < ?
      AND (SELECT count(*) FROM provider_usage WHERE owner=? AND created_at>=? AND kind=?) < ?
      AND (SELECT coalesce(sum(output_tokens),0) FROM provider_usage WHERE owner=? AND created_at>=?) + ? <= ?
      AND (?<>'workers-ai' OR (EXISTS(SELECT 1 FROM inference_consent WHERE owner=?) AND
        (SELECT coalesce(sum(units),0) FROM provider_usage WHERE provider='workers-ai' AND created_at>=?)+?<=1800)) RETURNING rowid AS id`)
      .bind(owner, updateId, now, kind, tokens, provider,units,owner, updateId, token, now, owner, updateId,
        this.limits.operations - Number(saveAnswer), owner, day, kind, cap - Number(saveAnswer),
        owner, day, tokens + (saveAnswer ? Math.min(1200, this.limits.perCall) : 0), this.limits.tokens,provider,owner,day,units).first<{id:number}>();
    if (!row) throw new ProviderError('Local execution or daily provider budget reached. Check /usage.');
    return row.id;
  }

  async infer(providerId:string,provider:AIProvider,request:AIRequest,units:number){
    const remainingMs=this.deadline-Date.now();
    const tokens=Math.min(request.maxOutputTokens??1200,this.limits.perCall,remainingMs<4000?360:this.limits.perCall);
    if(!this.trace.modelAttempts && await this.db.prepare("SELECT 1 FROM provider_usage WHERE owner=? AND update_id=? AND kind='model' LIMIT 1").bind(this.lease.owner,this.lease.updateId).first()){
      this.trace.providerFailure=true;
      throw new ProviderError('An earlier attempt for this delivery was interrupted. The model call was not replayed. Inspect /usage before requesting a fresh answer.');
    }
    let id:number;
    try{
      if(tokens<=0)throw new ProviderError('The model output budget is zero. Check /usage.');
      id=await this.reserve('model',tokens,request.purpose==='classification',providerId,units);
    }catch(e){this.trace.budgetBlocked=true;throw e;}
    const started=Date.now();
    this.trace.modelAttempts++;
    this.trace.memory=Math.max(this.trace.memory,request.attachedRecords??0);
    let incomplete=false,outcome='failed';
    let inputTokens:number|null=null,outputTokens:number|null=null;
    const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:null;
    try{
      const text=await provider.generateResponse({...request,maxOutputTokens:tokens,
        onUsage:(input,output)=>{inputTokens=count(input);outputTokens=count(output);},
        onValidation:v=>{this.trace.validation=v;request.onValidation?.(v);},
        onIncomplete:()=>{incomplete=true;this.trace.incomplete=true;request.onIncomplete?.();}});
      outcome=incomplete?'shortened':'answered';
      this.trace.modelResults++;
      this.trace.contributors.push({provider:providerId,purpose:request.purpose??'answer'});
      if(request.purpose==='review'&&!incomplete)this.trace.reviewed=true;
      return text;
    }catch(e){this.trace.providerFailure=true;if(e instanceof TemporaryModelError)outcome=e.reason;throw e;}
    finally{
      await this.db.prepare('UPDATE provider_usage SET outcome=?,elapsed_ms=?,reported_input=?,reported_output=? WHERE rowid=?').bind(outcome,Date.now()-started,inputTokens,outputTokens,id).run();
    }
  }

  research(provider: ResearchProvider): ResearchProvider {
    return { research: async query => {
      let id:number;
      try { id=await this.reserve('search', 0); }
      catch (error) { this.trace.budgetBlocked = true; throw error; }
      const started=Date.now();
      let outcome='failed';
      try {
        const text = await provider.research(query);
        this.trace.searchSucceeded = true;
        outcome='answered';
        return text;
      } catch (error) {
        this.trace.providerFailure = true;
        if(error instanceof ProviderError)throw new ProviderError(error.message+' Current research could not be verified.');
        throw error;
      } finally {
        await this.db.prepare('UPDATE provider_usage SET outcome=?,elapsed_ms=? WHERE rowid=?').bind(outcome,Date.now()-started,id).run();
      }
    } };
  }

  async report(): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const usage = await this.db.prepare(`SELECT count(CASE WHEN kind='model' THEN 1 END) AS models,
      count(CASE WHEN kind='search' THEN 1 END) AS searches, coalesce(sum(output_tokens),0) AS tokens
      FROM provider_usage WHERE owner=? AND created_at>=?`).bind(this.lease.owner, now - now % 86400)
      .first<{models:number; searches:number; tokens:number}>();
    const byProvider=await this.db.prepare("SELECT coalesce(provider,'gemini') AS name,count(*) AS calls,count(reported_output) AS measured,sum(reported_input) AS observedInput,sum(reported_output) AS observedOutput,sum(output_tokens) AS tokens, sum(CASE WHEN outcome IN ('answered','shortened') THEN 1 ELSE 0 END) AS replies FROM provider_usage WHERE owner=? AND kind='model' AND created_at>=? GROUP BY coalesce(provider,'gemini')").bind(this.lease.owner,now-now%86400).all<{name:string;calls:number;tokens:number;replies:number;measured:number;observedInput:number|null;observedOutput:number|null}>();
    return ['Local reservations today (UTC)', 'Model calls ' + usage?.models + '/' + this.limits.models,
      'Search calls ' + usage?.searches + '/' + this.limits.searches,
      'Output tokens reserved ' + usage?.tokens + '/' + this.limits.tokens,
      'Per message: ' + this.limits.operations + ' external calls, ' + this.limits.milliseconds + ' ms.',
      ...byProvider.results.map(r=>r.name+': '+r.calls+' attempts reserved, '+r.tokens+' tokens reserved, '+r.replies+' recorded responses. Provider-reported input/output: '+(r.observedInput??'unknown')+'/'+(r.observedOutput??'unknown')+'; output counts present for '+r.measured+' attempts.'),
      'Provider dashboards show actual billed usage.'].join('\n');
  }
}
