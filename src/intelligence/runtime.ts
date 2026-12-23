import type { limits } from './budget.ts';
import { MODES } from './routing.ts';

export const VERSION = '1.0.0-rc.5.2';

export function capabilities(model: string, inference: boolean, search: boolean, history: boolean, days: number, policy: ReturnType<typeof limits>, brief = false, channel: 'telegram'|'web'='telegram') {
  if (brief) return 'JARVIS Lite '+VERSION+' on Cloudflare Workers. Gemini '+model+' '+(inference?'configured':'unavailable')+
    '; Tavily public research '+(search?'configured':'unavailable')+'; D1 memory, journal and idea vault available. Recent context '+(history?'opted in':'off')+
    '. Only authorized record payloads are available to this call. Only the application can execute tools. Do not narrate actions or invent capabilities. Owner-directed jobs, local tasks, goals, daily plans and reminder storage are available. Opt-in scheduled notifications require a schedule and owner consent. Optional owner-authorized voice and read-only Calendar availability are reported below. Device access is disabled. Budget per update: '+policy.operations+' calls, '+policy.perCall+' output tokens/call, '+policy.milliseconds+' ms.';
  return [
    'JARVIS Lite ' + VERSION + ' · Cloudflare Worker runtime · owner-authenticated ' + (channel==='web'?'web':'Telegram') + '.',
    'Gemini ' + model + (inference ? ' configured' : ' unavailable (key missing)') +
      '; Tavily public search ' + (search ? 'configured' : 'unavailable (key missing)') + '. Configuration does not establish service health.',
    'D1 memory, decision journal and idea vault available. Automatic attachment requires an active confirmed per-record grant. Restricted records stay local.',
    'Recent conversation ' + (history ? 'enabled' : 'disabled') + ' · up to six pairs for ' + days + ' day(s). /context on, off, status or days 1–7. /clear erases retained turns.',
    'Modes: ' + MODES.join(', ') + '. Consequential decisions can receive a budgeted second review.',
    'Limits per owner/day: ' + policy.models + ' model calls, ' + policy.searches + ' searches, ' + policy.tokens +
      ' output tokens. Per update: ' + policy.operations + ' external calls, ' + policy.perCall + ' tokens per generation, ' + policy.milliseconds + ' ms.',
    'Owner-directed jobs, local tasks, goals, daily plans and reminder storage are available. Scheduled notifications require /notifications on and an explicit schedule. Public research and inference run only through the application. Optional voice and read-only primary Calendar availability require separate grants. No unrestricted autonomous jobs, local files, client contact or device monitoring.'
  ].join('\n');
}

export class Execution {
  contributors:{provider:string;purpose:string}[]=[];
  modelAttempts = 0;
  modelResults = 0;
  modelRetried = false;
  validation = "";
  searchAttempted = false;
  searchSucceeded = false;
  cached = false;
  sources = 0;
  synthesized = false;
  validatedFindings: string[] = [];
  researchRecord?: {query:string;report:string};
  memory = 0;
  reviewed = false;
  reviewRequired = false;
  providerFailure = false;
  budgetBlocked = false;
  incomplete = false;

  summary() {
    const search = this.cached ? 'cached evidence' : this.searchSucceeded ? 'succeeded' : this.searchAttempted ? 'attempted' : 'not run';
    return 'Execution · search ' + search + ' · sources ' + this.sources + (this.sources ? (this.synthesized ? ' · synthesized' : ' · excerpts only') : '') + ' · attached records ' + this.memory + (this.validation ? ' · '+this.validation : '') +
      ' · critical review ' + (this.reviewed ? 'completed' : this.reviewRequired ? 'required but incomplete' : 'not requested') +
      (this.providerFailure ? ' · provider failure' : '') + (this.budgetBlocked ? ' · budget reached' : '') +
      (this.incomplete ? ' · incomplete' : '') + ' · Model attempts/results '+this.modelAttempts+'/'+this.modelResults+(this.modelRetried ? ' · transient retry attempted' : '') + (this.contributors.length?' · '+this.contributors.map(c=>c.purpose+' by '+c.provider).join(', '):'');
  }
}
