import { isRecord, postJson } from "../providers/http.ts";
import { ProviderError } from "../providers/types.ts";
import { looksSensitive } from "../security/input.ts";
import { matchesQuantity, quantitative, tablePassage } from "./quantity.ts";
import { preparePublicQuery } from "./query.ts";
import { billingSearch, matchesPublisher, publisherDomains, scopedTopic, wantsOfficial } from "./publishers.ts";
import { billingScope, findings } from "./findings.ts";
import { researchDimensions } from "./dimensions.ts";
import { officialPages, staleScope } from "./documents.ts";

export interface ResearchProvider {
  research(query: string, retained?: {query:string;report:string}, cacheOnly?:boolean): Promise<string>;
}

interface Source {
  url: URL;
  title: string;
  excerpt: string;
  date: string | undefined;
  score: number | null;
  matches: number;
  answersQuantity: boolean;
}

function cleanText(value: unknown, limit: number): string {
  if (typeof value !== "string") return "";
  const plain = value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/<[^>]{1,256}>/g, "")
    .replace(/\[\s*\d+(?:\s*[,–-]\s*\d+)*\s*\]/g, "")
    .replace(/(?:\b[a-z][\w+.-]*:\/\/|\bwww\.)\S+/gi, "")
    // Keep hostnames in quoted text readable while reserving clickable URLs for the source field.
    .replace(/([\p{L}\d-])\.(?=[\p{L}][\p{L}\d-]+(?:[./?#]|\b))/gu, "$1[.]")
    .replace(/\s+/g, " ").trim();
  return plain.length > limit ? plain.slice(0, limit - 1).trimEnd() + "…" : plain;
}

// Keep the finding extractive. Start a long excerpt at its most relevant sentence
// and retain its immediate context, including qualifications, within the limit.
function selectPassage(content: unknown, queryTerms: Set<string>): string {
  const passage = cleanText(content, 2400);
  if (passage.length <= 300) return passage;
  const sentences = passage.split(/(?<=[.!?])\s+/u);
  let bestStart = 0;
  let bestMatches = 0;
  for (const [index, sentence] of sentences.entries()) {
    const words = new Set(sentence.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
    let matches = 0;
    for (const term of queryTerms) if (words.has(term)) matches++;
    if (matches > bestMatches) {
      bestMatches = matches;
      bestStart = index;
    }
  }
  const selection = sentences.slice(bestStart).join(" ");
  if (selection.length <= 300) return selection;
  const lastBreak = selection.lastIndexOf(" ", 299);
  return selection.slice(0, lastBreak > 225 ? lastBreak : 299) + "…";
}

function matchTerm(word: string): string {
  if (word === "eligibility") return "eligible";
  return word.length > 4 && /[^s]s$/.test(word) ? word.slice(0, -1) : word;
}

// Prefer complete paragraphs that actually address a requested dimension. No table
// flattening or fragment concatenation. Selection never turns a snippet into a quote.
function comparisonPassage(raw:string,topic:string,initial:string,title:string,url:URL) {
  const dimensions=researchDimensions(topic);
  if(!dimensions.length||!raw)return initial;
  const score=(excerpt:string)=>{
    const facts=findings({id:1,title,url:url.href,excerpt},topic);
    if(!facts.length)return -1;
    return dimensions.filter(d=>facts.some(f=>d.pattern.test(f))).length;
  };
  let best=initial,weight=score(initial);
  for(const part of raw.split(/\n\s*\n/).slice(0,100)){
    if(part.length>850||part.includes('|')||!/[.!]\s*$/.test(part)||looksSensitive(part))continue;
    const plain=cleanText(part.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*/g,''),651);
    if(!plain||plain.length>650||looksSensitive(plain))continue;
    const quality=score(plain);
    if(quality>weight){best=plain;weight=quality;}
  }
  return best;
}

function readSource(value: unknown, queryTerms: Set<string>, topic:string): Source | undefined {
  if (!isRecord(value) || typeof value.url !== "string" || value.url.length > 500) return;
  let url: URL;
  try {
    url = new URL(value.url);
  } catch {
    return;
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return;
  // Results are links for a person to consult. The Worker never fetches these URLs.
  if (!url.hostname.includes(".") || /\.(?:local|localhost|internal)$|^[\d.]+$/.test(url.hostname)) return;
  if (looksSensitive(String(value.title ?? '')) || looksSensitive(String(value.content ?? '')) || looksSensitive(url.href) ||
      /(?:[?&])[^=&]*(?:token|key|secret|signature|password|auth)[^=&]*=/i.test(url.search)) return;
  const title = cleanText(value.title, 100);
  const numeric = quantitative(topic);
  const raw = typeof value.raw_content === 'string' ? value.raw_content.slice(0,48000) : '';
  const table = numeric ? tablePassage(raw || String(value.content ?? ''),topic) : undefined;
  let excerpt = table ? cleanText(table,650) : selectPassage(value.content, queryTerms);
  if(wantsOfficial(topic) && /\b(?:billing units?|subscription requirements?)\b/i.test(topic)){
    const terms=raw.split(/\n\s*\n/).filter(p=>p.length<=650 && !p.includes('|') && billingScope(topic,p) && /[.!?]\s*$/.test(p) &&
      /\b(?:neurons?|tokens?|per million|paid tier|free tier|billing account)\b/i.test(p) && !looksSensitive(p));
    const qualified=terms.find(p=>/\b(?:cost|billing|pricing|price)\b/i.test(p) && /\binput and output tokens\b/i.test(p))
      ?? terms.find(p=>/\b(?:upgrade|upgrading|link|linking|activate)\b/i.test(p) && /\bbilling account\b/i.test(p))
      ?? terms.find(p=>/\b(?:per day|daily|per million|per 1M)\b/i.test(p) && /\b(?:neurons?|tokens?)\b/i.test(p))
      ?? terms.find(p=>/\b(?:free|paid|billing)\b/i.test(p) && /\b(?:neurons?|tokens?)\b/i.test(p))
      ?? terms.find(p=>/\b(?:require|enable|set up|link|activate)\b/i.test(p));
    if(qualified)excerpt=cleanText(qualified.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*/g,''),650);
  }
  if (numeric && !matchesQuantity(topic,excerpt)) {
    // A complete relevant paragraph may be present in Markdown even when the search snippet missed it.
    const paragraph = raw.split(/\n\s*\n/).find(p=>!p.includes('|') && p.length<=650 && matchesQuantity(topic,p)
      && (!/\bfree\b/i.test(topic) || /\bfree\b/i.test(p)) && /[.!?]\s*$/.test(p));
    if (paragraph && !looksSensitive(paragraph)) excerpt = cleanText(paragraph,650);
  }
  if(wantsOfficial(topic)&&!numeric)excerpt=comparisonPassage(raw,topic,excerpt,title,url);
  if (looksSensitive(excerpt) || !billingScope(topic,excerpt)) return;
  if (!title || !excerpt) return;
  const timestamp = typeof value.published_date === "string" ? Date.parse(value.published_date) : NaN;
  const vocabulary = (title + " " + excerpt + " " + url.pathname).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const words = new Set(vocabulary.map(matchTerm));
  const matches = [...queryTerms].filter(term => words.has(matchTerm(term))).length;
  const score = typeof value.score === "number" && value.score >= 0 && value.score <= 1 ? value.score : null;
  return { title, excerpt, url, score, matches, answersQuantity:numeric && matchesQuantity(topic,excerpt), date: Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0, 10) : undefined };
}

function documentationHost(source: Source): boolean {
  return /^(?:docs?|developer|developers)\.|\.gov(?:\.[a-z]{2})?$/.test(source.url.hostname);
}

function sourceIdentity(url: URL): string {
  const key = new URL(url.href);
  key.hash = "";
  // Canonicalize only for deduplication. The rendered URL always comes from the source.
  const names: string[] = [];
  key.searchParams.forEach((_value, name) => names.push(name));
  for (const name of names) {
    if (/^(?:utm_|gclid$|fbclid$)/i.test(name)) key.searchParams.delete(name);
  }
  key.searchParams.sort();
  return key.href.replace(/\/$/, "");
}

const publishers: [RegExp,string][] = [[/cloudflare/i,'cloudflare.com'],[/\b(?:gemini|google ai)\b/i,'google.com'],[/tavily/i,'tavily.com'],[/telegram/i,'telegram.org']];
function rankSources(sources: Source[], constrained: boolean, topic:string): Source[] {
  const preferred = publishers.filter(([subject])=>subject.test(topic)).map(([,host])=>host);
  const official = (source:Source) => !/^(?:community|forums?|discuss|support-community)\./i.test(source.url.hostname) && preferred.some(host=>source.url.hostname===host || source.url.hostname.endsWith('.'+host));
  const matched = sources.some(source => source.matches > 0);
  const ranked = sources.filter(source => {
    if (source.matches > 0) return true;
    if (source.score !== null) return source.score >= 0.65;
    return constrained || !matched;
  }).sort((a, b) => Number(b.answersQuantity)-Number(a.answersQuantity) || Number(official(b))-Number(official(a)) || Number(documentationHost(b)) - Number(documentationHost(a))
    || b.matches - a.matches || (b.score ?? 0) - (a.score ?? 0));
  const seenLinks = new Set<string>();
  const seenPassages = new Set<string>();
  const unique=ranked.filter(source => {
    const key = sourceIdentity(source.url);
    const passage = source.excerpt.toLowerCase().replace(/[^\p{L}\d]+/gu, " ").trim();
    if (seenLinks.has(key) || seenPassages.has(passage)) return false;
    seenLinks.add(key);
    seenPassages.add(passage);
    return true;
  });
  const dimensions=constrained?researchDimensions(topic):[];
  if(!dimensions.length)return unique.slice(0,3);
  // With three slots, prefer new evidence over another copy of an already covered term.
  const missing=new Set(dimensions);
  const choices=unique.map(s=>({s,facts:findings({...s,id:1,url:s.url.href},topic)}));
  const picked:Source[]=[];
  while(choices.length && picked.length<3){
    const coverage=(facts:string[])=>[...missing].filter(d=>facts.some(f=>d.pattern.test(f)));
    choices.sort((a,b)=>coverage(b.facts).length-coverage(a.facts).length||Number(!!b.facts.length)-Number(!!a.facts.length));
    const next=choices.shift()!;
    picked.push(next.s);
    coverage(next.facts).forEach(d=>missing.delete(d));
  }
  return picked;
}

// Compare only like units. Distinct plans and publication dates can explain different figures.
function compareFigures(sources: Source[]): string {
  const seen = new Map<string, { value: number; citation: number }>();
  let agreement = "";
  for (const [index, source] of sources.entries()) {
    const matches = source.excerpt.matchAll(/\b(\d+(?:,\d{3})*(?:\.\d+)?)\s+(requests?|tokens?|credits?|rows?)\s*(?:per\s+|\/\s*)(minute|hour|day|month|year)\b/gi);
    for (const match of matches) {
      const value = Number(match[1].replace(/,/g, ""));
      const unit = match[2].toLowerCase().replace(/s$/, "") + "s per " + match[3].toLowerCase();
      const first = seen.get(unit);
      if (!first) {
        seen.set(unit, { value, citation: index + 1 });
      } else if (first.citation !== index + 1 && first.value !== value) {
        return "Figures to reconcile · [" + first.citation + "] reports " + first.value + " " + unit
          + " and [" + (index + 1) + "] reports " + value + " " + unit
          + ". Check the plan, product and effective date before using either figure.";
      } else if (first.citation !== index + 1 && sources[first.citation - 1].url.hostname !== source.url.hostname) {
        agreement = "Both [" + first.citation + "] and [" + (index + 1) + "] report " + value + " " + unit
          + ". Confirm the listed plan applies to your account when estimating capacity.";
      }
    }
  }
  return agreement;
}

function compareEligibility(sources: Source[]): string {
  const evidence = new Map<string, { negative: boolean; citation: number }>();
  for (const [index, source] of sources.entries()) {
    // Compare statements with the same named subject. A match signals a potential
    // discrepancy; region, tier or version can legitimately change eligibility.
    const statements = source.excerpt.matchAll(/(?:^|[.!?]\s+)([\p{L}\d][\p{L}\d -]{1,55}?)\s+(?:is|are)\s+(not\s+|un)?(available|supported|eligible|included)\b/giu);
    for (const state of statements) {
      const subject = state[1].trim();
      const key = subject.toLowerCase().replace(/^the\s+/, "") + "|" + state[3].toLowerCase();
      const negative = Boolean(state[2]);
      const first = evidence.get(key);
      if (!first) evidence.set(key, { negative, citation: index + 1 });
      else if (first.citation !== index + 1 && first.negative !== negative) {
        return "Possible disagreement about " + subject + " · [" + first.citation + "] and [" + (index + 1)
          + "] report different availability or eligibility. Check the publisher’s date and the region, version or plan each passage covers.";
      }
    }
  }
  return "";
}

function readingSuggestion(query: string, count: number): string {
  if (/\b(pricing|costs?|quotas?|free tier)\b/i.test(query)) {
    return "Check the linked pricing terms for billing units, reset dates and overage charges at your expected usage.";
  }
  if (/\b(internship|eligibility|scholarship|application deadline)\b/i.test(query)) {
    return "Confirm the application deadline, location and entry requirements on the organizer’s current application page.";
  }
  if (/\b(github|repository|framework|library)\b/i.test(query)) {
    return "Check the project’s current release, license and installation requirements before adopting it.";
  }
  return count > 1
    ? "Compare [1] with [2] and check the publisher’s current wording before acting."
    : "Open [1] to check the surrounding context and seek a second source before acting.";
}

export class TavilyResearchProvider implements ResearchProvider {
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;

  constructor(apiKey: string, fetcher: typeof fetch = fetch) {
    this.apiKey = apiKey;
    this.fetcher = fetcher;
  }

  async research(input: string): Promise<string> {
    if (!this.apiKey) throw new ProviderError("Web research needs a Tavily API key. Configure TAVILY_API_KEY.");
    const query = preparePublicQuery(input);
    // A leading site:domain restricts the query to an owner-selected publisher.
    const filter = /^site:([a-z0-9-]+(?:\.[a-z0-9-]+)+)\s+(.+)$/i.exec(query);
    const topic = filter?.[2] ?? query;
    const officialQuota = /\bcloudflare\b/i.test(topic) && /\bfree\b/i.test(topic) && /\b(?:quotas?|limits?|allowances?|pricing)\b/i.test(topic);
    const known=publisherDomains(query);
    const domains=filter || wantsOfficial(topic) || (officialQuota && known.length===1) ? known : [];
    if(wantsOfficial(topic) && !domains.length)throw new ProviderError('Specify the official publisher using /research site:domain followed by the public topic.');
    const stop = new Set("what is are which how the for and to with can you show find about now current latest compare versus".split(" "));
    const queryTerms = new Set((topic.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter(term => !stop.has(term)));
    const numeric = quantitative(topic);
    const focused = numeric ? topic.replace(/^(?:what is |the current )+/i,"").replace(/row[- ]read\b/gi,"rows read").replace(/\s*(?:[?!.]\s*)?(?:cite the source[.!]?)$/i,"").trim() : topic;
    const pages=officialPages(topic,domains);
    const data = await postJson(this.fetcher, {
      service: "Tavily",
      endpoint: pages.length?"https://api.tavily.com/extract":"https://api.tavily.com/search",
      headers: { Authorization: "Bearer " + this.apiKey },
      timeoutMs: 8000,
      maxResponseBytes: 768 * 1024,
      body: pages.length ? {urls:pages.map(p=>p.url),extract_depth:'basic',format:'markdown',timeout:7} : {
        query: !domains.length && known.length===1 && known[0]==='developers.cloudflare.com' && topic.length<350 && /\b(?:quotas?|limits?|pricing)\b/i.test(topic)
          ? focused+' site:developers.cloudflare.com' : (filter?scopedTopic(topic,domains[0]):undefined) ?? billingSearch(topic,domains) ?? focused,
        ...(domains.length ? { include_domains: domains.includes('ai.google.dev') ? [...domains,'aistudio.google.com'] : domains } : {}),
        search_depth: "basic",
        auto_parameters: false,
        max_results: 5,
        include_published_date: true,
        include_answer: false,
        include_raw_content: numeric || (wantsOfficial(topic) && (researchDimensions(topic).length || /\b(?:billing units?|subscription requirements?)\b/i.test(topic))) ? "markdown" : false,
      },
    });
    if (!isRecord(data) || !Array.isArray(data.results)) throw new ProviderError("Search returned an unreadable result.");

    const sources: Source[] = [];
    for (const result of data.results.slice(0, 5)) {
      if(pages.length){
        if(!isRecord(result)||typeof result.raw_content!=='string'||result.raw_content.length>160000)continue;
        const page=pages.find(p=>p.url===result.url);
        if(!page||sources.some(s=>s.url.href===page.url))continue;
        const part=page.select(result.raw_content.replace(/\r\n/g,'\n'));
        if(!part||part.length>950||looksSensitive(part))continue;
        const excerpt=cleanText(part.replace(/\\(?=[[*])/g,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*/g,''),950);
        const source:Source={url:new URL(page.url),title:page.title,excerpt,date:undefined,matches:1,score:null,answersQuantity:matchesQuantity(topic,excerpt)};
        if(!staleScope(page.url,excerpt)&&findings({id:1,title:page.title,url:page.url,excerpt},topic).length)sources.push(source);
        continue;
      }
      const source = readSource(result, queryTerms,topic);
      if (!source||staleScope(source.url.href,source.excerpt)) continue;
      if(wantsOfficial(topic) && source.url.protocol!=='https:')continue;
      if(wantsOfficial(topic) && /\/llms(?:-full)?\.txt$/i.test(source.url.pathname))continue;
      if (domains.length && !domains.some(domain=>matchesPublisher(source.url.hostname,domain) ||
        (!wantsOfficial(topic) && source.url.hostname.endsWith('.'+domain)))) continue;
      sources.push(source);
    }
    const selected = rankSources(sources, domains.length>0,topic);
    if (!selected.length) return "I found no usable sources for this query. Try a narrower question or the publisher’s domain.";
    const passages = selected.map((s, i) => {
      const date = s.date ? " · source date " + s.date + " (estimated)" : "";
      return "[" + (i + 1) + "] " + s.title + date + "\n“" + s.excerpt + "”\n" + s.url.href;
    });
    const date = new Date().toISOString().slice(0, 10);
    return [
      "Web excerpts retrieved " + date + " UTC",
      ...passages,
      compareEligibility(selected) || compareFigures(selected),
      (selected.length === 1 ? "Only one relevant source was retrieved. " : "These excerpts may omit qualifications. ") + readingSuggestion(query, selected.length),
    ].filter(Boolean).join("\n\n");
  }
}
