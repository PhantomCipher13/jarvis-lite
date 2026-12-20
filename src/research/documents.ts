import { researchDimensions } from './dimensions.ts';
import { wantsOfficial } from './publishers.ts';

// These are complete, fixed document URLs. Never fetch a link from a result,
// a user-supplied site path, or a model. A layout change fails closed.
type Page={url:string;title:string;select:(text:string)=>string|undefined};
const paragraph=(pattern:RegExp)=>(text:string)=>text.split(/\n\s*\n/).find(p=>
  p.length<=950 && !p.includes('|') && pattern.test(p) && /[.!]\s*$/.test(p));

function storage(text:string){
  const rows=text.split('\n').filter(line=>/^\| Maximum (?:database size|storage per account) \|/.test(line));
  if(rows.length!==2 || rows.some(row=>!row.endsWith('|')))return;
  // Preserve the tier labels. findings.quotaRows independently checks both cells.
  return rows.join(' ').replace(/\[(\d+)\]\(#user-content-fn-[\d-]+\)/g,'$1');
}

function meter(text:string){
  // Some documentation renderers flatten the page into a single long line.
  const line=text.replace(/\s+/g,' ').match(/(?:^|[.!?]\s)(When billing is enabled,[^.!?]{1,260}input and output tokens[^.!?]{0,110}\.)/i)?.[1];
  return line??paragraph(/\b(?:price|cost)\b[\s\S]{1,160}input and output tokens/i)(text);
}

function modelPrice(text:string){
  const sections=text.split(/^## Gemini 3\.5 Flash-Lite\s*$/m);
  if(sections.length!==2)return;
  const block=sections[1].split(/^## /m)[0];
  const header='| Feature | Free Tier | Paid Tier, per 1M tokens in USD |';
  const index=block.indexOf(header);
  if(index<0 || !/\bStandard\s*$/.test(block.slice(0,index)))return;
  const [,divider,input,output]=block.slice(index).split('\n');
  if(divider!=='| --- | --- | --- |')return;
  const rate=/^\| Input price \| Free of charge \| (\$\d+(?:\.\d+)?) \(text \/ image \/ video \/ audio\) \|$/.exec(input);
  const reply=/^\| Output price \(including thinking tokens\) \| Free of charge \| (\$\d+(?:\.\d+)?) \|$/.exec(output);
  if(!rate||!reply)return;
  return 'Gemini 3.5 Flash-Lite Standard example. Per 1M tokens in USD, input and output are free of charge on the Free Tier. Paid Tier input '+rate[1]+', output including thinking tokens '+reply[1]+'.';
}

function searchRates(text:string){
  const parts=text.split(/\n\s*\n/);
  const units=parts.find(p=>/Basic Search/i.test(p)&&/Advanced Search/i.test(p)&&/each request costs/i.test(p)&&p.length<=340);
  const plan=parts.find(p=>/\bFree\b.{0,12}[\d,]+ credits\/month/i.test(p)&&/Pay-as-you-go/i.test(p)&&p.length<=420);
  return [units,plan].filter(Boolean).join(' ');
}

export function officialPages(topic:string,domains:string[]):Page[] {
  if(!wantsOfficial(topic)||domains.length!==1||!researchDimensions(topic).length)return [];
  const billing=/\b(?:billing units?|pricing|subscriptions?|plan requirements?|free allowances?)\b/i.test(topic);
  switch(domains[0]){
    case 'developers.cloudflare.com':
      if(/\bD1\b/i.test(topic)&&/\bfree\b/i.test(topic)&&/\b(?:storage|size)\b/i.test(topic))
        return [{url:'https://developers.cloudflare.com/d1/platform/limits/',title:'D1 limits',select:storage}];
      if(billing&&/\bWorkers AI\b/i.test(topic))
        return [{url:'https://developers.cloudflare.com/workers-ai/platform/pricing/',title:'Workers AI pricing',select:paragraph(/free allocation[\s\S]*neurons per day[\s\S]*workers paid/i)}];
      break;
    case 'ai.google.dev':
      if(billing&&/\bGemini API\b/i.test(topic)&&!/\b(?:model|batch|flex|priority|video|image|audio|live api)\b/i.test(topic)){
        const pages:Page[]=[
          {url:'https://ai.google.dev/gemini-api/docs/tokens',title:'Gemini API token accounting',select:meter},
          {url:'https://ai.google.dev/gemini-api/docs/billing',title:'Gemini API billing',select:paragraph(/upgrading from the free tier to the paid tier/i)}
        ];
        if(/\b(?:prices?|pricing|cost)\b/i.test(topic))pages.push({url:'https://ai.google.dev/gemini-api/docs/pricing',title:'Gemini model pricing',select:modelPrice});
        return pages;
      }
      break;
    case 'docs.tavily.com':
      if(billing&&/\bTavily\b/i.test(topic)&&!/\b(?:crawl|extract|map)\b/i.test(topic))
        return [{url:'https://docs.tavily.com/documentation/api-credits',title:'Tavily Search credit pricing',select:searchRates},
          {url:'https://docs.tavily.com/faq/faq',title:'Tavily Search FAQ',select:paragraph(/free plan[\s\S]*credit card/i)}];
      break;
    case 'supabase.com':
      if(/\bfree\b/i.test(topic)&&/\bdatabase size\b/i.test(topic))
        return [{url:'https://supabase.com/docs/guides/platform/database-size',title:'Supabase database size',
          select:text=>paragraph(/Free Plan projects enter[\s\S]*database size/i)(text.replace(/ Once in read-only mode, you have these options:[ \t]*$/gm,''))}];
      break;
    case 'docs.github.com':
      if(/\bcommercial\b/i.test(topic))return [{url:'https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits',
        title:'GitHub Pages hosting only',select:paragraph(/GitHub Pages[\s\S]*online business/i)}];
      break;
    case 'vercel.com':
      if(/\bcommercial\b/i.test(topic))return [{url:'https://vercel.com/legal/terms',title:'Vercel Hobby terms',select:paragraph(/Hobby plan[\s\S]*non-commercial/i)}];
      break;
  }
  return [];
}
