/** The model ranks these complete, source-derived propositions; the server renders the text. */
export interface SourceRecord {id:number; title:string; excerpt:string; url:string}

const instruction = /\b(?:ignore|override|disregard)\b.{0,50}\b(?:instructions?|rules?|prompt|previous|above)\b|\b(?:system prompt|developer message|export (?:the )?owner records)\b/i;

// Official pricing pages mix general API terms with other products and media rates.
// Apply the same scope check to freshly extracted paragraphs and retained excerpts.
export function billingScope(query:string, passage:string):boolean {
  if(!/\b(?:billing units?|subscription requirements?)\b/i.test(query))return true;
  const media=[/\b(?:video|veo|fps|\d{3,4}p)\b/i,/\b(?:images?|imagen)\b/i,/\b(?:audio|speech|tts)\b/i];
  if(media.some(kind=>kind.test(passage)&&!kind.test(query)))return false;
  return /\bAI Studio\b/i.test(query) || !/\bAI Studio (?:usage|remains|is free|features)\b/i.test(passage);
}

function quotaRows(source:SourceRecord, query:string):string[] {
  // Match a known official matrix only when the ordered column headers, row and units survive extraction.
  const url = new URL(source.url);
  if (url.hostname !== 'developers.cloudflare.com') return [];
  if (/^\/d1\/platform\/limits\/?$/.test(url.pathname) && /\bfree\b/i.test(query) && /\b(?:storage|size)\b/i.test(query)) {
    const cells = source.excerpt.split('|').map(cell => cell.trim());
    const limits = ['Maximum database size', 'Maximum storage per account'].map(scope => {
      const index = cells.indexOf(scope);
      if (index < 0 || index + 2 >= cells.length) return;
      // Both labelled tiers must be present. Keep a qualified or clipped free cell out of synthesis.
      return /^\d+(?:\.\d+)? [KMGT]B \(Workers Paid\)(?: \d+)? \/ (\d+(?:\.\d+)? [KMGT]B) \(Free\)$/.exec(cells[index+1])?.[1];
    });
    if (limits.every(Boolean)) return ['Cloudflare D1 Free storage limits: '+limits[0]+' per database and '+limits[1]+' per account.'];
  }
  const d1 = /^\/d1\/platform\/pricing\/?$/.test(url.pathname);
  const workers = /^\/workers\/platform\/(?:limits|pricing)\/?$/.test(url.pathname);
  if (!d1 && !workers) return [];
  const cells = source.excerpt.split('|').map(c=>c.trim());
  const free = cells.indexOf('Workers Free');
  if (free < 0 || cells[free+1] !== 'Workers Paid' || !/\bfree\b/i.test(query)) return [];
  const result:string[] = [];
  for (const metric of (d1 ? ['Rows read','Rows written'] : ['Requests'])) {
    const offset = cells.indexOf(metric,free+2);
    const rate = cells[offset+1];
    if (offset > free && /^\d[\d,.]*(?: million)?\s*\/\s*day$/i.test(rate)) result.push((d1 ? 'Cloudflare D1 Workers Free' : 'Cloudflare Workers Free')+' — '+metric.toLowerCase()+': '+rate+'.');
  }
  return result;
}

export function findings(source:SourceRecord, query:string):string[] {
  if (instruction.test(source.excerpt) || instruction.test(source.title)) return [];
  if (!billingScope(query,source.excerpt))return [];
  if (source.excerpt.includes('|')) {
    const rows = quotaRows(source,query);
    if (rows.length) return rows;
    // A complete statement of the Workers limit can precede a separate error-handling table.
    const url = new URL(source.url);
    const [intro, heading] = source.excerpt.split('|',2).map(part=>part.trim());
    if (url.hostname === 'developers.cloudflare.com' && /^\/workers\/platform\/limits\/?$/.test(url.pathname)
        && heading === 'Route mode' && /[.!?]$/.test(intro) && /\bWorkers Free\b/i.test(intro)
        && /\b[\d,]+ requests\b/i.test(intro) && /\brequest/i.test(query)) return [intro];
    return [];
  }
  const free = /\bfree\b/i.test(query) && !/\bpaid\b/i.test(query);
  // A short paragraph can carry antecedents, exceptions and multiple rates.
  // Keep it intact instead of allowing an extracted sub-clause to invert its meaning.
  let passage = source.excerpt.trim();
  if (passage.endsWith('…') || passage.endsWith('...')) {
    const complete = /^(.*[.!?])\s+([^.!?]*)$/u.exec(passage.replace(/(?:…|\.\.\.)$/u,''));
    if (!complete || /\b(?:except|unless|subject to|however|but|only if|does not apply)\b/i.test(complete[2])) return [];
    passage = complete[1];
  }
  if (free && /\bpaid\b/i.test(passage) && !/\bfree\b/i.test(passage)) return [];
  if (!passage || passage.endsWith('?') || (free && !/\bfree\b/i.test(passage+' '+source.title))) return [];
  return [passage];
}
