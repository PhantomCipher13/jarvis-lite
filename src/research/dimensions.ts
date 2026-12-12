const dimensions = [
  {name:'Cost',pattern:/\b(?:costs?|prices?|pricing|budget|paid|free tier)\b/i,action:'Estimate the bill from your workload and the cited billing scope.'},
  {name:'Latency',pattern:/\b(?:latency|speed|response time|performance)\b/i,action:'Measure response time with the same representative workload for each option.'},
  {name:'Privacy',pattern:/\b(?:privacy|retention|retains?|training|personal data)\b/i,action:'Check that the documented retention and training terms permit your intended inputs.'},
  {name:'Capacity',pattern:/\b(?:limits?|quotas?|storage|capacity|allowance)\b/i,action:'Compare expected peak and daily usage against the cited units and reset periods.'},
  {name:'Deployment',pattern:/\b(?:deploy|deployment|hosting|operations|maintenance)\b/i,action:'Validate setup and recovery on a small isolated workload before committing.'},
  {name:'Compatibility',pattern:/\b(?:compatibility|support|supported|language|platform)\b/i,action:'Check the exact required version, environment and feature before selecting an option.'}
] as const;

export function researchDimensions(query:string){
  if(!/\b(?:compar\w*|versus|vs|trade.?offs?|investigat\w*)\b/i.test(query))return [];
  return dimensions.filter(d=>d.pattern.test(query)).slice(0,4);
}
