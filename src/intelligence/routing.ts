import { wantsOfficial } from '../research/publishers.ts';
export const MODES = ['quick', 'analytical', 'strategic', 'research', 'critical', 'business', 'technical', 'alignment', 'learning', 'memory'] as const;
export type Mode = typeof MODES[number];
export type Depth = 'quick' | 'standard' | 'deep';
export interface Route {
  mode: Mode;
  depth: Depth;
  needsClassification: boolean;
  needsResearch: boolean;
  needsReview: boolean;
  clarification?: string;
}

const memoryIntent = /^(?:(?:please|can you|could you)\s+)*(?:(?:remember|save|record|store|log)\s+(?:that\b|this\b|my\b|an?\b)|(?:archive|forget|retrieve|list|show|find|update|edit)\s+(?:(?:me|my|all|the|latest|recent|saved|archived|completed|active)\s+){0,5}(?:memor(?:y|ies)|notes?|projects?|goals?|decisions?|ideas?|journal|tasks?)\b)|\b(?:what (?:have (?:we|i)|did (?:we|i)) (?:save|decide|record)|what do you remember about|idea vault)\b/i;
const alignment = /\b(?:align(?:ment|ed)?|distract(?:ed|ion|ing)?|stay(?:ing)? (?:on track|focused)|sidetrack(?:ed)?|procrastinat\w*|falling behind|spread(?:ing)? (?:myself|too) thin|keep starting|keep me accountable|my (?:current |top )?priorit(?:y|ies)|off track)\b/i;
const restorative = /\b(?:rest(?:ing)?|recover(?:y|ing)?|recharge|exercis(?:e|ing)|sleep|family time|time (?:off|with (?:my )?family)|intentional recreation|take a break|weekend off)\b/i;
const review = /\b(?:criti(?:que|cize)|challenge (?:my|our|this)|red[- ]team|find (?:the )?(?:flaws?|weaknesses)|stress[- ]test|poke holes|devil.s advocate|pre[- ]?mortem|critical review|what could go wrong|review (?:my|our|this|the) (?:idea|plan|assumptions?|pitch|proposal|reasoning))\b/i;
const learn = /\b(?:teach|explain|studying|revise|revision|exam|learn(?:ing)?|practice problems?|help me understand|walk me through|quiz me|tutor|explain like)\b/i;
export const teachingRequested = (text:string) => /\b(?:teach (?:me|us)|help (?:me|us) (?:learn|understand)|quiz (?:me|us)|tutor|practice (?:problems?|questions?)|explain like|walk (?:me|us) through|learn(?:ing)? (?:how|about|to)|revise for (?:an? |the |my )?(?:exam|test|quiz))\b/i.test(text)
  || /^explain\s+(?!(?:what (?:I|my|our)|my |our ))/i.test(text.trim());
const profileRecall = /^(?:please )?(?:(?:explain|describe|summari[sz]e|tell me) (?:what (?:I (?:am|study)|my|our)|my (?:academic background|business|profile|studies|goals))|what (?:do you (?:know|remember) about (?:me|my)|am I studying|is my (?:business|academic background)))\b/i;
const tech = /\b(?:software|framework|database|algorithm|latency|debug\w*|cache|caching|query plan|schema|migration|deadlock|stack trace|deploy\w*|architecture|hosting|worker|sqlite|postgres\w*|d1|typescript|python|node\.js|react|docker|inference|embeddings?|language model|api|webhooks?|codebase|production incident|tests? fail\w*)\b/i;
const business = /\b(?:sales|sell|leads?|customer|clients?|prospect\w*|quot(?:e|ing)|invoice|negotiat\w*|business model|startup|start-up|conversion|revenue|profit|pricing|unit economics|validate (?:demand|my idea)|willingness to pay|cash flow|agency)\b/i;
const strategy = /\b(?:strateg\w*|prioriti[sz]\w*|roadmap|opportunit\w*|long[- ]term|which project|next quarter|allocate|priorities|career|quit|drop out|leave (?:my )?(?:job|degree)|direction should|go full[- ]time|portfolio or)\b/i;
const analysis = /\b(?:compar\w*|versus|vs\.?|trade[- ]?offs?|pros and cons|should (?:i|we)|choose|choosing|alternatives?|weigh|worth|analy[sz]\w*|options?|calculate|work out|estimate|break[- ]even)\b/i;
const significant = /\b(?:irreversible|life savings|all (?:of )?my savings|multi[- ]year|annual contract|binding contract|(?:quit|leave|resign from) (?:my |a |the )?(?:job|degree|course|college|school|university)|drop(?:ping)? out|(?:take|taking|sign|borrow)\b.{0,30}\b(?:loan|debt)|production migration|migrat\w*\b.{0,30}\bproduction|bet the business)\b/i;
const elaborate = /\b(?:in depth|deep (?:dive|analysis)|comprehensive|scenario planning|second[- ]order|across (?:several|multiple) scenarios)\b/i;
const fresh = /\b(?:latest|current(?:ly)?|up[- ]to[- ]date|right now|as of|still (?:supported|maintained|open|eligible|available)|newest|this (?:year|month)|today.s)\b/i;
const publicSubject = /\b(?:platforms?|provider|services?|api|models?|frameworks?|releases?|version|eligibility|internships?|scholarships?|hackathons?|registrations?|deadlines?|applications?|news|polic(?:y|ies)|rules?|pricing|prices?|quotas?|free[- ]tier|limits?|cloudflare|gemini|github|workers?|tavily|market rates?|regulations?)\b/i;
const publicLookup = /\b(?:search (?:online|the web)|look (?:it |this )?up|find (?:official|sources|published|recent)|verify (?:against|from|with) (?:the )?(?:official|published)|check (?:the )?(?:official|published)|cite (?:the |your )?sources|research (?:online|the web)|^research (?:the |whether |which |what |how |current |latest ))\b/i;
const publicAvailability = /\b(?:when (?:does|is)\b.{0,85}\b(?:applications? (?:close|open)|registration (?:open|close)|application deadline)|(?:application|registration) deadline (?:for|of)|how much (?:does|is)\b.{0,70}\b(?:pricing|costs?|per month)|(?:is|are)\b.{0,60}\bstill (?:open|maintained|supported|available))\b/i;
const noSearch = /\b(?:(?:don.t|do not|never|without)\s+(?:an?\s+)?(?:web\s+)?(?:search\w*|brows\w*|look\w* (?:it )?up)|use only (?:my|this|the supplied)|offline only|no (?:web|search|browse))\b/i;
const personalLookup = /\b(?:my|our|team.s|client.s) (?:current |latest |recent |next |saved |archived )*(?:notes?|schedule|deadlines?|priorities|projects?|budget|journal|application status|decisions?|pricing|prices?|quotas?|account limits?)\b/i;

export const searchForbidden = (text:string) => noSearch.test(text);

export function route(text: string, decision = false): Route {
  const query = text.trim();
  let mode: Mode = 'quick';
  const recall = profileRecall.test(query) && !decision && !strategy.test(query) && !analysis.test(query);
  const localMemory = memoryIntent.test(query) || (/^(?:what (?:is|are|was|were)|what.s|show|recall|list|find)\b/i.test(query) && personalLookup.test(query))
    || /^\/(?:memories|remember|forget|edit|view|archive|restore|vault|journal|feedback|maintenance)\b/i.test(query);
  const explicitSearch = /^(?:(?:please|can you|could you)\s+)*(?:research|look up|search for|search online for)\s+(?!methods?\b|methodology\b|plan\b)/i.test(query);
  const opportunitySearch = /\b(?:find|look for|which|are there any)\b.{0,65}\b(?:internships?|scholarships?|hackathons?|openings?|opportunities)\b/i.test(query);
  const event = /\b(?:elections?|president|prime minister|championship|winner|finals?|match|tournament|news|vote|forecasts?|weather|earthquake|product recalls?)\b/i.test(query);
  const eventLookup = event && /\b(?:who (?:won|is winning)|results? of|today|yesterday|tonight|current|now|latest|this (?:season|morning|week))\b/i.test(query);
  if (!localMemory && !noSearch.test(query) && /^(?:who won (?:the |yesterday['’]s |today['’]s )?(?:final|match|election)(?: yesterday| today)?|what happened in (?:today['’]s|yesterday['’]s|the) election)\??$/i.test(query)) {
    return { mode: 'research', depth: 'standard', needsClassification: false, needsResearch: false, needsReview: false,
      clarification: /election/i.test(query) ? 'Which country, region or election should I check?' : 'Which competition or teams should I check?' };
  }
  const external = !recall && !localMemory && !noSearch.test(query) && (wantsOfficial(query) || explicitSearch || opportunitySearch || publicLookup.test(query) || eventLookup ||
    (fresh.test(query) && publicSubject.test(query)) || publicAvailability.test(query) || /^\/research\b/i.test(query));
  const competingCommitment = /\b(?:side project|unrelated (?:project|idea)|another project)\b/i.test(query)
    && /\b(?:exam\w*|overdue|tight deadline|already committed|client deliver\w*|income goal|other obligations)\b/i.test(query);

  if (recall) mode = 'quick';
  else if (localMemory) mode = 'memory';
  else if (external) mode = 'research';
  else if (review.test(query) || /\b(?:independent|second) review\b/i.test(query)) mode = 'critical';
  else if (competingCommitment || alignment.test(query) || (restorative.test(query) && /\b(?:distraction|work|priority|guilty|goal|should i|productive)\b/i.test(query))) mode = 'alignment';
  else if (teachingRequested(query) && !decision && !/\b(?:should (?:i|we)|prioriti[sz]e|choose|compare)\b/i.test(query)) mode = 'learning';
  else if (strategy.test(query) || (decision && !tech.test(query) && !business.test(query))) mode = 'strategic';
  else if (tech.test(query)) mode = 'technical';
  else if (business.test(query)) mode = 'business';
  else if (analysis.test(query) || decision || /\ball\b.+\bno\b.+\bcan\b.+\?/i.test(query)) mode = 'analytical';
  else if (learn.test(query) && teachingRequested(query)) mode = 'learning';

  const consequential = significant.test(query) && (decision || analysis.test(query) || strategy.test(query) || review.test(query) || tech.test(query));
  const depth: Depth = mode === 'quick' ? 'quick' : (consequential || elaborate.test(query)) ? 'deep' : 'standard';
  const needsReview = (consequential || /\b(?:independent|second|critical) review\b/i.test(query)) && mode !== 'research' && mode !== 'memory';
  // Short greetings and context-dependent follow-ups need one answer at most.
  // Reserve an extra classification for substantial requests without a strong lexical signal.
  const substantial = query.split(/\s+/u).length >= 13 || (query.length >= 45 && /\p{Script=Devanagari}|\p{Script=Han}|\p{Script=Arabic}/u.test(query));
  const needsClassification = mode === 'quick' && !recall && !noSearch.test(query) && substantial;
  return { mode, depth, needsClassification, needsResearch: external, needsReview };
}
