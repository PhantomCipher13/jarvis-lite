const dimensions = [
  {name:'Billing unit',pattern:/\b(?:billing units?|per (?:million|thousand|request|token|minute|second|gb)|neurons?|per (?:[\d,]+|1M) (?:input |output )?tokens?|(?:cost|price|pricing|billed)\b[^.!?]{0,110}\binput and output tokens|each request costs? \d+ API credits?)\b/i,action:'Check the meter and unit before multiplying by expected usage.'},
  {name:'Plan eligibility',requested:/\b(?:subscriptions?|eligibility|plan restrictions?|plan requirements?|billing (?:method|account)|credit card|requires? a paid)\b/i,pattern:/\b(?:subscriptions?|paid plan|requires? a paid|free plan|workers free|billing method|billing account|free tier|paid tier|credit card)\b/i,action:'Confirm that the selected model and feature are available on the intended plan.'},
  {name:'Cost',pattern:/\b(?:costs?|prices?|pricing|budget|paid|free tier)\b/i,action:'Estimate the bill from your workload and the cited billing scope.'},
  {name:'Latency',pattern:/\b(?:latency|speed|response time|performance)\b/i,action:'Measure response time with the same representative workload for each option.'},
  {name:'Privacy',pattern:/\b(?:privacy|retention|retains?|training|personal data)\b/i,action:'Check that the documented retention and training terms permit your intended inputs.'},
  {name:'Capacity',pattern:/\b(?:limits?|quotas?|storage|capacity|allowance)\b/i,action:'Compare expected peak and daily usage against the cited units and reset periods.'},
  {name:'Deployment',pattern:/\b(?:deploy|deployment|hosting|operations|maintenance)\b/i,action:'Validate setup and recovery on a small isolated workload before committing.'},
  {name:'Compatibility',pattern:/\b(?:compatibility|support|supported|language|platform)\b/i,action:'Check the exact required version, environment and feature before selecting an option.'}
] as const;

export function researchDimensions(query:string){
  if(!/\b(?:compar\w*|versus|vs|trade.?offs?|investigat\w*)\b/i.test(query))return [];
  return dimensions.filter(d=>('requested' in d ? d.requested : d.pattern).test(query)).slice(0,6).map(d=>{
    // A model-specific Free tier exception does not establish the subscription requirements.
    if(d.name==='Plan eligibility' && /\bsubscription requirements?\b/i.test(query))
      return {...d,pattern:/\b(?:subscription|subscribe|paid plan|billing (?:account|method)|credit card|prepay)\b/i};
    return d;
  });
}
