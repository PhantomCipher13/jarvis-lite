import { eveningPlan, eveningRequest } from '../executive/evening.ts';
import { answer } from '../agent/assistant.ts';
import { naturalExecutive, executiveCommand } from '../executive/commands.ts';
import { jobCommand } from '../agent/jobs.ts';
import { assignment, decompose, fingerprint, type Pending } from '../intelligence/assignment.ts';
import type { Execution } from '../intelligence/runtime.ts';
import { naturalMemory } from './natural-memory.ts';
import { profileCommand, recallProfile } from '../memory/profile.ts';
import { importCommand } from '../memory/import.ts';
import { memoryCommand } from './memory-commands.ts';
import { preparePublicQuery } from '../research/query.ts';
import { DAY_LIMIT, MAX_INPUT, MINUTE_LIMIT } from '../config/env.ts';
import { categories, type Category, type Changes, type Lease, type Repository } from '../memory/repository.ts';
import { ProviderError, type AIProvider } from '../providers/types.ts';
import type { ResearchProvider } from '../research/provider.ts';
import { looksLikeCredential, looksSensitive } from '../security/input.ts';

interface Services {
  webChat?:boolean;
  calendar?:import('../calendar/availability.ts').CalendarSource;
  repo: Repository;
  ai?: AIProvider;
  research?: ResearchProvider;
  model: string;
  manifest: (brief?:boolean) => Promise<string>;
  trace: Execution;
  repliedRequest?: string;
  usage: () => Promise<string>;
  clearCache: () => Promise<void>;
}
interface Reply { text: string; changes?: Changes }

const HELP = `JARVIS Lite
Send a question, a plan to critique, or a choice you are weighing. Public questions that need fresh facts can trigger Tavily research. Google may review free-tier inputs and outputs. Share only non-confidential information with either service.

/calendar — connect or disconnect read-only availability
/voice — optional speech input and reply preferences
/providers — inspect provider configuration, health and optional public inference consent
/capabilities — configured features and limits
/trace <request> — include execution details
/plan <request> — authorize a resumable plan for 24 hours
/continue — resume a saved plan, or reply to your original request with /continue
/context status or /context days <1–7> — inspect context or set retention
/task add TITLE | minutes=30 · /tasks · /goal · /goals · /milestone
/today MINUTES · /replan MINUTES · /planning · /commitment · /reviewday · /reminder
/focus on|off · /proactive stop|resume|jobs|limit N|retry ID
/notifications on|off · /schedules · /schedule status ID
/briefing · /evening · /weekly · /unfinished · /obstacle TEXT
/job OBJECTIVE · /jobs · /run ID · /approve ID HASH · /canceljob ID · /answerjob ID TEXT
/profile [field] · /import JSON — owner profile and previewed import
/memoryhelp — permission controls, priorities, idea vault, journal, feedback and maintenance
/usage — today's model, token and search reservations
/clearcache — erase your temporary research cache

/context on or /context off — keep or erase recent chat context in D1. Off by default. When on, recent chat is sent with your next question.
/clear — erase recent chat context
/research <public query> — send just this query to Tavily

/remember <category> <text> — save in your D1
/memories [page] — browse saved items
/projects [page] — browse projects
/find <text> — search saved items
/view <id> — read one item
/edit <id> <new text> — replace its text
/forget <id> — delete one item
/ask <id> <question> — share one item with Gemini for this answer
/status — see settings and local usage

Available categories include ${categories.join(', ')}.
Example: /remember project Build a website for the college club.`;

function positiveId(value: string): number | undefined {
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;
}

function firstWord(value: string): [string, string] {
  const match = /^(\S+)\s+([\s\S]+)$/.exec(value);
  return match ? [match[1], match[2].trim()] : [value, ''];
}

function tooLong(text: string): boolean { return text.length > 1200; }

async function list(repo: Repository, owner: string, category?: Category, page = 1, query?: string): Promise<Reply> {
  const rows = await repo.memories(owner, { category, page, query });
  if (!rows.length) return { text: 'No saved items on this page match your request.' };
  const lines = rows.map(({ id, category, text }) => {
    const preview = text.replace(/\s+/g, ' ');
    return '#' + id + ' · ' + category + ' · ' + (preview.length > 115 ? preview.slice(0, 114) + '…' : preview);
  });
  const footer = query ? 'Use /view <id> to read an item. Refine your query for more matches.'
    : 'Use /view <id> to read an item.' + (rows.length === 10 ? ' For the next page, send /' +
      (category === 'project' ? 'projects ' : category ? 'category ' + category + ' ' : 'memories ') + (page + 1) + '.' : '');
  return { text: lines.join('\n') + '\n\n' + footer };
}

export async function respond(text: string, lease: Lease, services: Services): Promise<Reply> {
  const { owner } = lease;
  const { repo, ai, research } = services;
  const inputLimit = text.length <= 4096 && decompose(text).sections.length > 1 ? 4096 : MAX_INPUT;
  if (text.length > inputLimit) return { text: 'Please shorten your message to ' + inputLimit + ' characters.' };
  if (looksLikeCredential(text)) return { text: 'This looks like a credential. I skipped processing and saving it. If it was real, rotate it and remove the Telegram message.' };
  if(!services.webChat&&eveningRequest(text))return eveningPlan(text,{db:repo.db,lease,calendar:services.calendar});
  const [verb, args] = text.startsWith('/') ? firstWord(text) : decompose(text).sections.length > 1 ? ['',text] : naturalExecutive(text) ?? naturalMemory(text) ?? ['', text];
  const command = verb.split('@')[0].toLowerCase();
  if(services.webChat&&!['','/tasks','/goals','/decide','/trace','/research','/plan','/continue'].includes(command))
    return {text:'Use the dedicated task or memory view. Grant changes and other controls require your private Telegram chat.'};
  const [first, rest] = firstWord(args);
  const id = positiveId(first);
  const memorySize = { text: 'Use up to 1,200 characters for one saved item.' };
  const missing = { text: 'I could not find that memory ID in your saved items. Use /memories.' };
  try {
    const executive=await executiveCommand(command,args,{db:repo.db,lease,calendar:services.calendar});
    if(executive)return executive;
    const job=await jobCommand(command,args,lease,repo,ai,research);
    if(job)return job;
    if(command==='/profile')return profileCommand(repo.db,owner,args);
    if(command==='/import')return importCommand(repo.db,lease,args);
    if (command) {
      const memoryReply = await memoryCommand(command, args, lease, repo);
      if (memoryReply) return memoryReply;
    }
    switch (command) {
      case '/capabilities': return {text:await services.manifest()};
      case '/usage': return {text: await services.usage()};
      case '/clearcache':
        await services.clearCache();
        return {text: 'Your temporary research cache was cleared.'};
      case '/category': {
        const page = rest ? positiveId(rest) : 1;
        return categories.includes(first as Category) && page && page <= 1_000_000
          ? list(repo, owner, first as Category, page) : {text:'Use /category <category> [page].'};
      }
      case '/start':
      case '/help': return { text: HELP };
      case '/status': {
        const s = await repo.status(owner);
        return { text: [
          'Chat model: ' + (ai ? services.model + ' (configured)' : 'missing Gemini key'),
          'Web research: ' + (research ? 'Tavily configured' : 'missing Tavily key'),
          'Recent context: ' + (s.historyEnabled ? 'on' : 'off') + ' · ' + s.turns + ' stored turns',
          'Saved items: ' + s.memories,
          'Admitted messages today (UTC): ' + s.requestsToday + '/' + DAY_LIMIT + ' · ' + MINUTE_LIMIT + ' per minute',
          'For remaining provider quota, check the provider dashboard.',
        ].join('\n') };
      }
      case '/context':
        if (!args || args === 'status') return {text:'Recent context '+((await repo.status(owner)).historyEnabled?'on':'off')+' · up to six pairs, '+await repo.retention(owner)+' day(s). /context on, /context off, /context days 1–7, /clear.'};
        if (/^days [1-7]$/.test(args)) return {text:'Retention set to '+rest+' day(s).',changes:{retentionDays:Number(rest)}};
        if (args === 'on') return { text: 'Context on. Up to six recent chat turns are kept within your retention setting and shared with Gemini in ordinary chat. Use /context off to erase them.', changes: { historyEnabled: true } };
        if (args === 'off') return { text: 'Context off. Your recent chat history was cleared from the active database.', changes: { historyEnabled: false } };
        return { text: 'Use /context on to share recent chat across turns or /context off to erase it.' };
      case '/clear': return { text: 'Recent chat history cleared from the active database.', changes: { clearHistory: true } };
      case '/remember':
        if (!categories.includes(first as Category) || !rest) return { text: 'Use /remember <category> <text>. Choose ' + categories.join(', ') + '.' };
        if (tooLong(rest)) return memorySize;
        return { text: 'Saved ' + first + ' #' + lease.memoryId + '.', changes: { memory: { op: 'save', category: first as Category, text: rest } } };
      case '/projects':
      case '/memories': {
        const page = args ? positiveId(args) : 1;
        if (!page || page > 1_000_000) return { text: 'Use a positive page number, for example ' + command + ' 2.' };
        return list(repo, owner, command === '/projects' ? 'project' : undefined, page);
      }
      case '/find':
        return args ? list(repo, owner, undefined, 1, args) : { text: 'Use /find <text> to search your saved items.' };
      case '/view':
      case '/edit':
      case '/forget':
      case '/ask': {
        const needsText = command === '/edit' || command === '/ask';
        if (!id || (needsText ? !rest : Boolean(rest))) return { text: 'Use ' + command + ' <id>' + (needsText ? (command === '/ask' ? ' <question>.' : ' <new text>.') : '.') };
        const item = await repo.memory(owner, id);
        if (!item) return missing;
        if (command === '/view') return { text: '#' + id + ' · ' + item.category + '\n' + item.text };
        if (command === '/forget') return { text: 'Deleted #' + id + '.', changes: { memory: { op: 'delete', id } } };
        if (command === '/edit') return tooLong(rest) ? memorySize : { text: 'Updated #' + id + '.', changes: { memory: { op: 'edit', id, text: rest } } };
        if (!ai) return { text: 'Chat needs the GEMINI_API_KEY secret. Memory commands are available.' };
        const allowed = await repo.canAsk(owner, id, 'gemini');
        if (!allowed || looksSensitive(allowed.text) || looksSensitive(rest)) return { text: 'This attachment or question is restricted for cloud inference. Use /details to inspect the item locally.' };
        return { text: await answer(ai, rest, { manifest:await services.manifest(true), memory: { category: allowed.category, text: allowed.text } }) };
      }
      case '/research':
        if (!args) return { text: 'Use /research <public query>. To restrict sources, begin with site:docs.example.org followed by your query.' };
        if (!research) return { text: 'Live research needs the TAVILY_API_KEY secret. No search was run. Current research could not be verified.' };
        return { text: await research.research(preparePublicQuery(args)) };
      case '/continue':
      case '/plan':
      case '/trace':
      case '/decide':
      case '': {
        let input = args;
        let saved: Pending | undefined;
        if (command === '/continue') {
          const data = await repo.pending(owner);
          if (!data) return {text:'No pending request. Use /plan followed by a request.'};
          saved = JSON.parse(data) as Pending;
          input = saved.original ?? services.repliedRequest?.replace(/^\/(?:decide|trace)(?:@\w+)?\s+/i,'') ?? '';
          if (!input || await fingerprint(input) !== saved.digest) return {text:'Reply to your original request in this private chat with /continue. Its text was not stored.'};
        }
        if (!input) return {text:'Include your question after '+command+'.'};
        if (/^(?:what (?:can you do|tools (?:do you have|are connected))|(?:list|show) your capabilities|do you have (?:access to |any )?(?:web research|persistent (?:storage|memory)|external tools))[?!. ]*$/i.test(input)) return {text:await services.manifest()};
        const decision=command==='/decide' || saved?.decision===true;
        const result = await assignment(input,{ai,research,decision,manifest:()=>services.manifest(true),
          profile:field=>recallProfile(repo.db,owner,field),history:()=>repo.history(owner),
          relevant:(q,alignment)=>repo.relevant(owner,q,'gemini',alignment)},services.trace,saved);
        const multi = decompose(input).sections.length > 1;
        const changes:Changes = {};
        let message = result.text;
        if(result.remaining.length && services.trace.providerFailure)message+='\n\nLocal commands remain available, including /tasks, /profile, /today and /usage.';
        if (result.remaining.length && (multi || services.trace.providerFailure || services.trace.incomplete || services.trace.sources > 0 || command==='/plan' || saved)) {
          services.trace.incomplete = true;
          const retain = command === '/plan' || saved?.original !== undefined;
          changes.pending = JSON.stringify({digest:await fingerprint(input),ids:result.remaining,
            original:retain ? input : undefined,compact:result.compact,decision:decision||undefined,searchedIds:result.searchedIds,
            publicFindings:retain && result.publicFindings ? result.publicFindings : undefined,
            publicResearch:retain ? services.trace.researchRecord ?? saved?.publicResearch : undefined});
          message += '\n\nUnfinished sections: '+result.remaining.join(', ')+'. '+(retain ? 'Send /continue' : 'Reply to your original message with /continue')+' within 24 hours.';
        } else if (saved || command==='/plan') changes.pending=null;
        if (result.rememberTurn && !services.trace.incomplete && !saved && !multi) changes.history={user:input,assistant:result.text};
        if (multi || command==='/trace') message+='\n\n'+services.trace.summary();
        return {text:message,changes};
      }
      default: return { text: 'Unknown command. Use /help to see the available commands.' };
    }
  } catch (error) {
    if (error instanceof ProviderError) return { text: error.message };
    throw error;
  }
}
