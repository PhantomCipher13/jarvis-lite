const dimensions = [
  {name:'Billing unit',pattern:/\b(?:billing units?|per (?:million|thousand|request|token|minute|second|gb)|neurons?|per (?:[\d,]+|1M) (?:input |output )?tokens?|(?:cost|price|pricing|billed)\b[^.!?]{0,110}\binput and output tokens|each request costs? \d+ API credits?)\b/i,action:'Check the meter and unit before multiplying by expected usage.'},
  {name:'Plan eligibility',requested:/\b(?:subscriptions?|eligibility|plan restrictions?|plan requirements?|billing (?:method|account)|credit card|requires? a paid)\b/i,pattern:/\b(?:subscriptions?|paid plan|requires? a paid|free plan|workers free|billing method|billing account|free tier|paid tier|credit card)\b/i,action:'Confirm that the selected model and feature are available on the intended plan.'},
  {name:'Cost',pattern:/\b(?:costs?|prices?|pricing|budget|paid|free tier)\b/i,action:'Estimate the bill from your workload and the cited billing scope.'},
  {name:'Latency',pattern:/\b(?:latency|speed|response time|performance)\b/i,action:'Measure response time with the same representative workload for each option.'},
  {name:'Privacy',pattern:/\b(?:privacy|retention|retains?|training|personal data)\b/i,action:'Check that the documented retention and training terms permit your intended inputs.'},
  {name:'Capacity',pattern:/\b(?:limits?|quotas?|storage|capacity|allowances?)\b/i,action:'Compare expected peak and daily usage against the cited units and reset periods.'},
  {name:'Commercial use',pattern:/\b(?:commercial|non-commercial|personal use|online business|e-commerce)\b/i,action:'Check the permitted use of the particular product, including hosting restrictions.'},
  {name:'Reset period',requested:/\breset (?:periods?|times?|cycles?)\b/i,pattern:/\b(?:daily|monthly|per (?:calendar )?(?:day|month)|each (?:day|month)|reset(?:s)? at)\b/i,action:'Keep daily and monthly allowances separate.'},
  {name:'Deployment',pattern:/\b(?:deploy|deployment|hosting|operations|maintenance)\b/i,action:'Validate setup and recovery on a small isolated workload before committing.'},
  {name:'Compatibility',pattern:/\b(?:compatibility|support|supported|language|platform)\b/i,action:'Check the exact required version, environment and feature before selecting an option.'}
] as const;

export function researchDimensions(query:string){
  if(!/\b(?:compar\w*|versus|vs|trade.?offs?|investigat\w*)\b/i.test(query))return [];
  return dimensions.filter(d=>('requested' in d ? d.requested : d.pattern).test(
    d.name==='Deployment'?query.replace(/\bcommercial hosting\b/gi,''):query)).slice(0,6).map(d=>{
    if(d.name==='Plan eligibility'&&/\bcommercial\b/i.test(query))
      return {...d,pattern:/\b(?:free (?:hobby plan|plan|web-hosting service)|paid plan|plan restrictions?)\b/i};
    if(d.name==='Plan eligibility'&&/\bplan requirements?\b/i.test(query))
      return {...d,pattern:/\b(?:paid plan|billing account|credit card|free plan|free:\s*[\d,]+ credits\/month)\b/i};
    // A model-specific Free tier exception does not establish the subscription requirements.
    if(d.name==='Plan eligibility' && /\bsubscription requirements?\b/i.test(query))
      return {...d,pattern:/\b(?:subscription|subscribe|paid plan|billing (?:account|method)|credit card|prepay)\b/i};
    if(d.name==='Capacity' && /\b(?:quotas?|allowances?|size limits?)\b/i.test(query))
      return {...d,pattern:/\b\d[\d,.]*\s*(?:[kmgt]i?b|neurons?|(?:api )?credits?|requests?|tokens?|rows?)\b/i};
    if(d.name==='Cost' && /\b(?:pricing|prices?)\b/i.test(query))
      return {...d,pattern:/(?:[$€£]\s*\d|\b\d[\d,.]*\s*(?:USD|EUR|INR|api credits?)\b|\b(?:free of charge|at no charge)\b)/i};
    return d;
  });
}
