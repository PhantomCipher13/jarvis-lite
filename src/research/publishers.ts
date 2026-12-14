const publishers: Array<[RegExp,string]> = [
  [/\b(?:Cloudflare|Workers AI)\b/i,'developers.cloudflare.com'],
  [/\bGemini\b/i,'ai.google.dev'],
  [/\bTavily\b/i,'docs.tavily.com'],
  [/\bGitHub\b/i,'docs.github.com'],
  [/\bVercel\b/i,'vercel.com'],
  [/\bNetlify\b/i,'docs.netlify.com'],
  [/\bSupabase\b/i,'supabase.com'],
];

export const wantsOfficial = (text:string) => /\bofficial (?:(?:current|latest|provider|product|api) ){0,2}(?:documentation|docs?|sources?|limits?|pricing|quotas?|verification)\b/i.test(text);
export function publisherDomains(query:string) {
  const site=/^site:([a-z0-9.-]+)\s/i.exec(query);
  const known=publishers.filter(([pattern])=>pattern.test(query)).map(([,domain])=>domain);
  if (!site) return known;
  const domain=site[1].toLowerCase();
  if (wantsOfficial(query) && known.length && !known.some(host=>matchesPublisher(domain,host))) return [];
  return [domain];
}
export function matchesPublisher(host:string,domain:string) {
  return host===domain || (domain==='ai.google.dev' && host==='aistudio.google.com');
}

export function billingSearch(topic:string,domains:string[]) {
  if(!wantsOfficial(topic)||!/\b(?:billing units?|subscription requirements?)\b/i.test(topic))return;
  // Preserve the other product and any requested model or plan in a joint search.
  if(domains.length===2 && domains.includes('ai.google.dev') && topic.length<=330)
    return topic+' Gemini API cost input and output tokens upgrade billing account';
  if(domains.length!==1)return;
  if(domains[0]==='developers.cloudflare.com' && /\bworkers ai\b/i.test(topic))
    return 'Workers AI pricing free allocation neurons daily limits Workers Paid plan';
  if(domains[0]==='ai.google.dev' && /\bgemini\b/i.test(topic))
    return 'Gemini API pricing free tier paid tier tokens billing requirements';
}
