import { route, searchForbidden } from './routing.ts';
import { selectGuidance } from './library.ts';
import { orchestrate, type IntelligenceServices } from './orchestrator.ts';
import { looksSensitive } from '../security/input.ts';
import { preparePublicQuery } from '../research/query.ts';
import { ProviderError } from '../providers/types.ts';
import type { Execution } from './runtime.ts';

export interface Section { id:number; text:string }
export interface Pending { digest:string; ids:number[]; original?:string; compact?:boolean }
export function decompose(input:string) {
  const markers = [...input.matchAll(/(?:^|\s)(?:\*\*)?(?:Q(?:uestion)?\s*)?(\d{1,2})[.)]\s+/gi)];
  if (markers.length >= 2 && markers.every((v,i)=>Number(v[1])===i+1)) {
    const intro = input.slice(0,markers[0].index).trim();
    const sections = markers.map((m,i)=>({id:i+1,text:input.slice(m.index!+m[0].length,markers[i+1]?.index).trim()}));
    return {intro,sections};
  }
  const clauses = input.split(/(?:;\s*|\?\s+(?=[A-Z])|\s+(?:and (?:then |also )?|then )(?=(?:research|check|compare|calculate|critique|recommend|look up)\b))/i).map(s=>s.trim()).filter(Boolean);
  if (clauses.length > 1 && new Set(clauses.map(s=>route(s).mode)).size > 1)
    return {intro:'',sections:clauses.map((text,i)=>({id:i+1,text}))};
  return {intro:'',sections:[{id:1,text:input}]};
}

export async function fingerprint(input:string) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}

export function arithmetic(text:string) {
  const quantities=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
  const deal = /\b(\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:[a-z-]+\s+){0,2}?(?:projects|websites|packages|sales|clients)\s+(?:at|priced at)\s+([₹$€])\s*([\d,]+)(?:\s+each)?/i.exec(text);
  if (!deal) return '';
  const price = Number(deal[3].replaceAll(',',''));
  const count = /^\d+$/.test(deal[1]) ? Number(deal[1]) : quantities.indexOf(deal[1].toLowerCase());
  const total = count*price;
  return Number.isSafeInteger(total) ? 'Conditional gross sales if all close: '+count+' × '+deal[2]+price+' = '+deal[2]+total+'. Signed revenue and costs require separate evidence.' : '';
}

export async function assignment(input:string, deps:IntelligenceServices, trace:Execution, selected?:Pending) {
  const {intro,sections} = decompose(input);
  const todo = sections.filter(s=>!selected || selected.ids.includes(s.id));
  const done = new Set<number>();
  const output:string[] = [];
  let singleTurn = false;
  let verifiedFindings: string | undefined;
  const guarded = looksSensitive(input) || /\b(?:offline only|keep (?:this|it) (?:private|local)|(?:do not|don't|never) (?:send|share|upload))\b/i.test(input);
  if (guarded) return {text:'I kept this request local. Remove sensitive details before asking for cloud assistance.',remaining:[],compact:false,rememberTurn:false};
  const multipart = sections.length > 1;
  const lookup = (s:Section)=>!searchForbidden(input) && route(s.text).needsResearch;
  const research = todo.find(lookup);
  if (research) {
    try {
      if (!deps.research) throw new ProviderError('Live research needs the TAVILY_API_KEY secret. No search was run.');
      const report = await deps.research.research(preparePublicQuery(research.text,true));
      output.push((multipart ? research.id+'. ' : '') + report);
      if (trace.sources) {
        if (trace.synthesized || !deps.ai) done.add(research.id);
        if (!report.startsWith('Source excerpts only')) verifiedFindings = report.split('\n\n').filter(line=>/\[\d+\]$/.test(line)).join('\n').slice(0,1600);
      }
    } catch (e) { if (!(e instanceof ProviderError)) throw e; output.push(e.message); }
  }
  const batch = todo.filter(s=>!lookup(s)).slice(0,selected?.compact ? 1 : 3);
  if (batch.length) {
    const question = batch.map(s=>s.id+'. '+s.text).join('\n');
    const styles = batch.map(s=>selectGuidance(s.text,route(s.text).mode,'standard').specialist);
    const framing = multipart ? 'Use these original section numbers. Start each answer on a new line with the number and a period. ' +
      'Answer every listed section concisely. '+[...new Set(styles)].join(' ') : '';
    try {
      const text = multipart ? [intro,question].filter(Boolean).join('\n') : input;
      const advice = await orchestrate(text,{...deps, advisoryOnly: multipart, findings: verifiedFindings, extra:[framing,arithmetic(input),
        selected?.compact ? 'Give a compact, self-contained answer to this unfinished section in two sentences.' : ''].filter(Boolean).join('\n')});
      const calculation = arithmetic(batch.map(s=>s.text).join(' '));
      output.push([advice.text,calculation].filter(Boolean).join('\n\n'));
      singleTurn = !multipart && advice.rememberTurn;
      if (batch.length===1 && !trace.incomplete && (advice.rememberTurn || trace.memory > 0 || (!multipart && !selected))) done.add(batch[0].id);
      else {
        const headings = [...advice.text.matchAll(/^(?:\*\*)?(\d{1,2})[.)](?:\*\*)?\s+(\S.*)/gm)];
        for (const [i,m] of headings.entries()) if ((!trace.incomplete || i < headings.length-1) && batch.some(s=>s.id===Number(m[1]))) done.add(Number(m[1]));
      }
    } catch (e) { if (!(e instanceof ProviderError)) throw e; output.push(e.message); }
  }
  return {text:output.join('\n\n'),remaining:todo.filter(s=>!done.has(s.id)).map(s=>s.id),compact:batch.some(s=>!done.has(s.id)),rememberTurn:singleTurn};
}
