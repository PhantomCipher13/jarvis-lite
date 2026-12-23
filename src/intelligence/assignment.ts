import { route, searchForbidden } from './routing.ts';
import { breakEven, calculate } from './calculation.ts';
import { selectGuidance } from './library.ts';
import { isolatedScenario, orchestrate, type IntelligenceServices } from './orchestrator.ts';
import { looksSensitive } from '../security/input.ts';
import { preparePublicQuery } from '../research/query.ts';
import { publisherDomains, wantsOfficial } from '../research/publishers.ts';
import { ProviderError } from '../providers/types.ts';
import type { Execution } from './runtime.ts';

export interface Section { id:number; text:string }
export interface Pending { digest:string; ids:number[]; original?:string; compact?:boolean; decision?:boolean; searchedIds?:number[]; publicFindings?:string; publicResearch?:{query:string;report:string} }
export function decompose(input:string) {
  if(breakEven(input)!==undefined)return {intro:'',sections:[{id:1,text:input}]};
  const markers = [...input.matchAll(/(?:^|\s)(?:\*\*)?(?:Q(?:uestion)?\s*)?(\d{1,2})[.)]\s+/gi)];
  if (markers.length >= 2 && markers.every((v,i)=>Number(v[1])===i+1)) {
    const intro = input.slice(0,markers[0].index).trim();
    const sections = markers.map((m,i)=>({id:i+1,text:input.slice(m.index!+m[0].length,markers[i+1]?.index).trim()}));
    return {intro,sections};
  }
  const bullets = [...input.matchAll(/^[ \t]*[-*•][ \t]+/gm)];
  if (bullets.length >= 2) {
    const sections = bullets.map((m,i)=>({id:i+1,text:input.slice(m.index!+m[0].length,bullets[i+1]?.index).trim()}));
    return {intro:input.slice(0,bullets[0].index).trim(), sections};
  }
  const clauses = input.split(/(?:;\s*|\?\s+(?=[A-Z])|\s+(?:and (?:then |also )?|then )(?=(?:research|check|compare|calculate|critique|recommend|look up)\b))/i).map(s=>s.trim()).filter(Boolean);
  for (let i=clauses.length-1;i>0;i--) {
    const reviewDirective=/^(?:please )?(?:give|include|perform|provide|do) (?:an? )?(?:independent|critical|second) review\b/i.test(clauses[i]);
    if (reviewDirective || /^(?:please )?(?:(?:cite|include|give|link|list) (?:the |your |official )?(?:source[s]?|citations?|references?)|give the inference|show (?:the |your )?(?:reasoning|work|calculation|arithmetic))[.!]?$/i.test(clauses[i])) {
      clauses[i-1]+='? '+clauses[i];
      clauses.splice(i,1);
    }
  }
  if (clauses.length > 1 && (new Set(clauses.map(s=>route(s).mode)).size > 1 ||
    clauses.every(s=>calculate(s)!==undefined)))
    return {intro:'',sections:clauses.map((text,i)=>({id:i+1,text}))};
  return {intro:'',sections:[{id:1,text:input}]};
}

export async function fingerprint(input:string) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}

export function arithmetic(text:string) {
  const quantities=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
  if (/\b(?:costs?|expenses?|monthly|yearly|annually|subscription|per (?:month|week|year|hour))\b/i.test(text)) return '';
  const deal = /\b(\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:[a-z-]+\s+){0,2}?(?:projects|websites|packages|sales|clients)\s+(?:at|priced at)\s+([₹$€])\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?![\w,%–—/-]|\.\d|\s*(?:to|[-–—])\s*[$€₹]?\d)/i.exec(text);
  if (deal && /^\s*(?:thousand|million|billion|percent|to\s+[$€₹]?\d)\b/i.test(text.slice(deal.index+deal[0].length))) return '';
  if (!deal) return '';
  const count = /^\d+$/.test(deal[1]) ? Number(deal[1]) : quantities.indexOf(deal[1].toLowerCase());
  if (deal[3].length > 14) return '';
  const price = BigInt(deal[3].replaceAll(',',''))*100n + BigInt((deal[4]??'').padEnd(2,'0'));
  const money = (cents:bigint) => deal[2]+String(cents/100n)+(cents%100n ? '.'+String(cents%100n).padStart(2,'0') : '');
  return 'Conditional gross sales if all close: '+count+' × '+money(price)+' = '+money(price*BigInt(count))+'. Signed revenue and costs require separate evidence.';
}

export async function assignment(input:string, deps:IntelligenceServices, trace:Execution, selected?:Pending) {
  const {intro,sections} = decompose(input);
  const todo = selected ? selected.ids.flatMap(id=>sections.filter(s=>s.id===id)) : sections;
  const done = new Set<number>();
  const output:string[] = [];
  let singleTurn = false;
  let verifiedFindings = selected?.publicFindings ?? '';
  const guarded = looksSensitive(input) || /\b(?:offline only|keep (?:this|it) (?:private|local)|(?:do not|don't|never) (?:send|share|upload))\b/i.test(input);
  if (guarded) return {text:'I kept this request local. Remove sensitive details before asking for cloud assistance.',publicFindings:'',remaining:[],compact:false,rememberTurn:false};
  const multipart = sections.length > 1;
  const inheritedOfficial=(s:Section)=>wantsOfficial(intro) && publisherDomains(s.text).length>0;
  const lookup = (s:Section)=>!searchForbidden(input) && (route(s.text).needsResearch || inheritedOfficial(s));
  const searchedIds=new Set(selected?.searchedIds??[]);
  const research = todo.find(lookup);
  if (research) {
    try {
      if (!deps.research) throw new ProviderError('Live research needs the TAVILY_API_KEY secret. No search was run. Current research could not be verified.');
      const topic=inheritedOfficial(research)?research.text+' using official documentation':research.text;
      const report = await deps.research.research(preparePublicQuery(topic,true),selected?.publicResearch,searchedIds.has(research.id));
      if(trace.searchSucceeded || trace.cached)searchedIds.add(research.id);
      output.push((multipart ? research.id+'. ' : '') + report);
      if (trace.sources) {
        if (trace.synthesized) done.add(research.id);
        if (!report.startsWith('Source excerpts only') && trace.validatedFindings.length) verifiedFindings = [verifiedFindings,'Section '+research.id+' evidence: '+trace.validatedFindings.join(' ')].filter(Boolean).join('\n').slice(-1800);
      }
    } catch (e) { if (!(e instanceof ProviderError)) throw e; output.push(e.message); }
  }
  const candidates=todo.filter(s=>!lookup(s)).slice(0,selected?.compact ? 1 : 3);
  // Do not strip conditions or shared premises. Resolve only self-contained
  // arithmetic when every non-research section in this batch is exact.
  const exact=multipart&&!intro&&candidates.length>0&&candidates.every(s=>calculate(s.text)!==undefined);
  if(exact)for(const s of candidates){
    output.push(s.id+'. '+calculate(s.text));
    done.add(s.id);
  }
  const batch=exact?[]:candidates;
  if (batch.length) {
    const question = batch.map(s=>s.id+'. '+s.text).join('\n');
    const styles = batch.map(s=>selectGuidance(s.text,route(s.text).mode,'standard').specialist);
    const framing = multipart ? 'Use these original section numbers. Start each answer on a new line with the number and a period. ' +
      'Answer every listed section concisely. '+[...new Set(styles)].join(' ') : '';
    try {
      const text = multipart ? [intro,question].filter(Boolean).join('\n') : input;
      const calculation = arithmetic(batch.map(s=>s.text).join(' '));
      // A completed or deferred section can contain the only marker that this is a hypothetical.
      const advice = await orchestrate(text,{...deps, isolateContext:deps.isolateContext || (multipart && isolatedScenario(input)),
        onReviewRequired:()=>{trace.reviewRequired=true;}, advisoryOnly: multipart, findings: verifiedFindings, extra:[framing,calculation,
        selected?.compact ? 'Give a compact, self-contained answer to this unfinished section in two sentences.' : ''].filter(Boolean).join('\n')});
      output.push([advice.text,calculation].filter(Boolean).join('\n\n'));
      singleTurn = !multipart && advice.rememberTurn;
      if (!multipart && advice.answered && !trace.incomplete) done.add(batch[0].id);
      else if (multipart && advice.answered) {
        const headings = [...advice.text.matchAll(/^(?:\*\*)?(\d{1,2})[.)](?:\*\*)?[ \t]*/gm)];
        for (const [i, heading] of headings.entries()) {
          const section = batch.find(s=>s.id===Number(heading[1]));
          const body = advice.text.slice(heading.index!+heading[0].length,headings[i+1]?.index).trim();
          if (!section || !body || (trace.incomplete && i===headings.length-1)) continue;
          if (/^(?:todo|tbd|pending|unanswered|not answered|skipped)[.! ]*$/i.test(body) || body===section.text) continue;
          done.add(section.id);
        }
      }
    } catch (e) { if (!(e instanceof ProviderError)) throw e; output.push(e.message); }
  }
  const remaining = todo.filter(s=>!done.has(s.id));
  // Do not starve later lookups when one public query repeatedly fails.
  if (research && remaining.includes(research) && remaining.length>1) {
    remaining.splice(remaining.indexOf(research),1);
    remaining.push(research);
  }
  return {publicFindings:verifiedFindings,searchedIds:[...searchedIds],text:output.join('\n\n'),remaining:remaining.map(s=>s.id),compact:batch.some(s=>!done.has(s.id)),rememberTurn:singleTurn};
}
