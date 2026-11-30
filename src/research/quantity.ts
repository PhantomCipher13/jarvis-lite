// Match the requested measure and period before an excerpt can support a numerical answer.
const periods = [
  /\b(?:daily|day|days)\b/i, /\b(?:monthly|month|months)\b/i,
  /\b(?:hourly|hours?|hrs?)\b/i, /\b(?:minutes?|min)\b/i, /\b(?:seconds?|sec)\b/i,
];
const measures = [
  /\b(?:rows?[- ]reads?|reads?[- ]rows?)\b/i, /\b(?:rows?[- ]writ(?:e|es|ten)|writ(?:e|es|ten)[- ]rows?)\b/i,
  /\brequests?\b/i, /\bstorage\b/i, /\b(?:artifacts?)\b/i, /\bjobs?\b/i,
];
export function quantitative(query:string) {
  return /\b(?:limits?|allowances?|quotas?|maximum|minimum|how many|how much)\b/i.test(query)
    && (periods.some(pattern=>pattern.test(query)) || /\b(?:bytes?|GB|MB|storage)\b/i.test(query));
}
export function matchesQuantity(query:string, text:string) {
  if (/\btotal storage\b/i.test(query) && !/\btotal\b/i.test(text)) return false;
  return /\b\d[\d,.]*\s*(?:(?:thousand|million|billion)\s*)?(?:(?:\/|per)\s*)?(?:requests?|rows?|reads?|writes?|jobs?|artifacts?|minutes?|seconds?|hours?|days?|months?|[kmgt]i?b|bytes?)\b/i.test(text) && [...periods,...measures].every(p=>!p.test(query) || p.test(text));
}

function cells(line:string) {
  return line.trim().replace(/^\||\|$/g,'').split('|').map(value=>value
    .replace(/\[([^\]]+)\]\([^()\s]+\)/g,'$1').replace(/[*\x60]/g,'').trim());
}

// Only simple numeric cells are promoted. Keep header, row and units together.
// A missing cell stays empty, so a neighboring paid column can never shift into its place.
export function tablePassage(markdown:string, query:string):string | undefined {
  const tier = /\b(free|starter|standard|basic|pro|paid|enterprise)\b/i.exec(query)?.[1];
  const column = new RegExp('\\b'+tier+'\\b','i');
  const lines = markdown.split(/\r?\n/);
  for (let i=1;i<lines.length-1;i++) {
    if (!lines[i].includes('|') || !/^[\s:|-]+$/.test(lines[i])) continue;
    const headers = cells(lines[i-1]);
    // CommonMark permits an empty leading header cell. Its separator fixes the column count.
    let width = cells(lines[i]).length;
    if (headers.length===width-1) headers.unshift('');
    if (headers.length!==width) continue;
    // Some documentation renderers omit the stub (metric) cell from both header and separator.
    const first = cells(lines[i+1]);
    const next = cells(lines[i+2] ?? '');
    if (tier && first.length===width+1 && next.length===first.length && headers.every(h=>/\b(?:free|starter|basic|standard|pro|paid|enterprise|premium)\b/i.test(h))
        && headers.some(h=>column.test(h)) && /^[A-Za-z]/.test(first[0]) && /^[A-Za-z]/.test(next[0])) {
      headers.unshift(''); width++;
    }
    if (!tier) {
      for (let j=i+1;j<lines.length && lines[j].includes('|');j++) {
        const row=cells(lines[j]);
        if (row.length!==width || row.some(c=>c.length>320) || !row.some(c=>/^\d[\d,.]*\s+[a-z]+$/i.test(c))) continue;
        const statement=row.map((c,n)=>c && headers[n] ? headers[n]+' = '+c : c).filter(Boolean).join('; ');
        const terms=query.toLowerCase().match(/[a-z]+(?:-[a-z]+)+/g) ?? [];
        if (statement.length<=620 && terms.every(term=>statement.toLowerCase().includes(term)) && matchesQuantity(query,statement)) return /[.!?]$/.test(statement) ? statement : statement+'.';
      }
      continue;
    }
    const index = headers.findIndex(h=>column.test(h));
    if (index<=0 || headers.filter(h=>column.test(h)).length!==1) continue;
    for (let j=i+1;j<lines.length && lines[j].includes('|');j++) {
      const row=cells(lines[j]);
      if (row.length!==width || !row[0] || row[0].length>90 || headers[index].length>60) continue;
      if (!/^\d[\d,.]*(?:\s+(?:thousand|million|billion))?(?:\s*(?:\/|per)?\s*(?:[a-z]+|\(total\))){0,4}$/i.test(row[index])) continue;
      const fact=headers[index]+' — '+row[0]+': '+row[index]+'.';
      if (matchesQuantity(query,fact)) return fact;
    }
  }
}
