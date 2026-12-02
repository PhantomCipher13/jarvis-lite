import type { Env } from '../config/env.ts';
import type { Database, Lease } from '../memory/repository.ts';
import { ProviderError, TemporaryModelError, type AIProvider } from '../providers/types.ts';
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
  private attachedRecords = 0;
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
      if (new URL(String(input)).hostname === 'generativelanguage.googleapis.com') {
        this.trace.modelAttempts++;
        this.trace.memory = Math.max(this.trace.memory,this.attachedRecords);
      }
      if (new URL(String(input)).hostname === 'api.tavily.com') this.trace.searchAttempted = true;
      return fetcher(input, { ...init, signal: init?.signal ? AbortSignal.any([timer, init.signal]) : timer }).catch(error => {
        if (timer.aborted) this.trace.budgetBlocked = true;
        throw error;
      });
    };
  }

  private async reserve(kind: 'model' | 'search', tokens: number, saveAnswer = false) {
    if (Date.now() >= this.deadline) throw new ProviderError('Execution time budget reached.');
    const { owner, updateId, token } = this.lease;
    const now = Math.floor(Date.now() / 1000);
    const day = now - now % 86400;
    const cap = kind === 'model' ? this.limits.models : this.limits.searches;
    const row = await this.db.prepare(`INSERT INTO provider_usage (owner,update_id,created_at,kind,output_tokens)
      SELECT ?,?,?,?,? WHERE EXISTS
        (SELECT 1 FROM deliveries WHERE owner=? AND update_id=? AND token=? AND state='work' AND lease_until>?)
      AND (SELECT count(*) FROM provider_usage WHERE owner=? AND update_id=?) < ?
      AND (SELECT count(*) FROM provider_usage WHERE owner=? AND created_at>=? AND kind=?) < ?
      AND (SELECT coalesce(sum(output_tokens),0) FROM provider_usage WHERE owner=? AND created_at>=?) + ? <= ?`)
      .bind(owner, updateId, now, kind, tokens, owner, updateId, token, now, owner, updateId,
        this.limits.operations - Number(saveAnswer), owner, day, kind, cap - Number(saveAnswer),
        owner, day, tokens + (saveAnswer ? Math.min(1200, this.limits.perCall) : 0), this.limits.tokens).run();
    if (row.meta.changes !== 1) throw new ProviderError('Local execution or daily provider budget reached. Check /usage.');
  }

  model(provider: AIProvider): AIProvider {
    return { generateResponse: async request => {
      const tokens = Math.min(request.maxOutputTokens ?? 1200, this.limits.perCall);
      if (!tokens) this.trace.budgetBlocked = true;
      if (!tokens) throw new ProviderError('The model output budget is zero. Check /usage.');
      const attempt = async () => {
        try { await this.reserve('model', tokens, request.purpose === 'classification'); }
        catch (error) { this.trace.budgetBlocked = true; throw error; }
        try {
          this.attachedRecords = request.attachedRecords ?? 0;
          let incomplete = false;
          const text = await provider.generateResponse({ ...request, onValidation:outcome=>{this.trace.validation=outcome;request.onValidation?.(outcome);}, maxOutputTokens: tokens, onIncomplete: () => {
            incomplete = true; this.trace.incomplete = true; request.onIncomplete?.();
          } });
          this.trace.modelResults++;
          if (request.purpose === 'review' && !incomplete) this.trace.reviewed = true;
          return text;
        } catch (error) { this.trace.providerFailure = true; throw error; }
      };
      try { return await attempt(); } catch (error) {
        if (!(error instanceof TemporaryModelError) || this.trace.modelRetried || request.purpose === 'classification' || this.deadline-Date.now()<1000) throw error;
        const priorAttempts = this.trace.modelAttempts;
        try { return await attempt(); } catch (second) {
          if (priorAttempts === this.trace.modelAttempts && this.trace.budgetBlocked) throw error;
          throw second;
        } finally { this.trace.modelRetried = this.trace.modelAttempts > priorAttempts; }
      }
    } };
  }

  research(provider: ResearchProvider): ResearchProvider {
    return { research: async query => {
      try { await this.reserve('search', 0); }
      catch (error) { this.trace.budgetBlocked = true; throw error; }
      try {
        const text = await provider.research(query);
        this.trace.searchSucceeded = true;
        return text;
      } catch (error) { this.trace.providerFailure = true; throw error; }
    } };
  }

  async report(): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const usage = await this.db.prepare(`SELECT count(CASE WHEN kind='model' THEN 1 END) AS models,
      count(CASE WHEN kind='search' THEN 1 END) AS searches, coalesce(sum(output_tokens),0) AS tokens
      FROM provider_usage WHERE owner=? AND created_at>=?`).bind(this.lease.owner, now - now % 86400)
      .first<{models:number; searches:number; tokens:number}>();
    return ['Local reservations today (UTC)', 'Model calls ' + usage?.models + '/' + this.limits.models,
      'Search calls ' + usage?.searches + '/' + this.limits.searches,
      'Output tokens reserved ' + usage?.tokens + '/' + this.limits.tokens,
      'Per message: ' + this.limits.operations + ' external calls, ' + this.limits.milliseconds + ' ms.',
      'Provider dashboards show actual billed usage.'].join('\n');
  }
}
