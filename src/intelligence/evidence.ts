const stages = [
  'Track financial stages separately. A prospect or unsigned proposal is an opportunity. A signed contract is a commitment subject to its terms. An invoice is a receivable. A payment is cash collected.',
  'Separate expenses, net profit and available cash. Derive spendable cash only from an opening balance, actual cash movements and obligations. Profit requires earned revenue and attributable costs.',
  'Use conditional forecasts. Never assign a close probability, margin or cost without supporting data. Identify the missing assumption that would change the decision.',
  'Report observed behavior separately from hypotheses about motivation. Ask a neutral question before interpreting an unexplained action.'
].join(' ');

export function evidenceDiscipline(question:string) {
  return /\b(?:booked|prospects?|proposals?|clients?|contracts?|cash|profit|invoic\w*|paid|payments?|expenses?|revenue|forecasts?|sales|income)\b/i.test(question)
    ? stages+' A booking alone establishes neither a receivable nor a collection date. For scheduling, give the allocation, remaining time and what cannot fit. Omit financial claims unless payment terms were supplied.' : '';
}

// All A do P. No B that does P does Q. Can an A do Q?
// Require A to be the same regular plural noun B with optional modifiers,
// both predicates to match exactly and no extra premises or requested work.
export function exclusionProof(question:string):string|undefined {
  const text=question.trim().replace(/\s+/g,' ');
  if(text.length>420)return;
  const parts=/^All ([a-z ]+)\. No ([a-z]+) (?:that|which) ([a-z ]+)\. Can (?:a|an) ([a-z ]+)\?(?: (?:give|explain|show) (?:the |your )?(?:inference|deduction|reasoning|conclusion)\.?)?$/i.exec(text);
  if(!parts)return;
  const [,first,noun,second,prompt]=parts;
  const split=first.toLowerCase().split(' ');
  const i=split.indexOf(noun.toLowerCase()+'s');
  if(i<0||i>2||split.length<i+3||/\b(?:and|or|not|if|unless|except|only|never|without|but|fake|former|alleged)\b/i.test(text))return;
  const subject=[...split.slice(0,i),noun.toLowerCase()].join(' ');
  const predicate=split.slice(i+1);
  const result=prompt.toLowerCase().slice(subject.length+1).split(' ');
  if(!prompt.toLowerCase().startsWith(subject+' ')||result.length<2)return;
  const singular=([verb,...rest]:string[])=>[verb+'s',...rest].join(' ');
  if(second.toLowerCase()!==singular(predicate)+' '+singular(result))return;
  return 'No. All '+first+', and no '+noun+' that '+second+'.';
}

// Withhold an explicit contradiction even when it appears in an otherwise plausible draft.
export function checkedAdvice(question:string, answer:string):string {
  if(/\b(?:booked|scheduled|confirmed|reserved)\b/i.test(question) &&
      !/\b(?:payment (?:is )?due|payable (?:on|upon)|paid (?:on|upon)|receivable (?:on|upon)|prepaid|net \d+)\b/i.test(question)){
    const timing=/\b(?:receivable|payable|paid|payment (?:is )?(?:due|guaranteed)|(?:cash|payment|revenue) (?:arrives|is (?:collected|received))) (?:on|at|upon|immediately after|after) (?:completion|delivery|submission|handoff)\b/i;
    if(timing.test(answer))answer=answer.replace(/\([^()\n]{1,160}\)/g,part=>timing.test(part)?'':part).replace(/ +([.,])/g,'$1');
    if(timing.test(answer))answer=answer.split(/(?<=[.!?])\s+|\n/).map(part=>{
      if(!timing.test(part)||/\b(?:not|no|if|unless|unknown|uncertain|whether)\b/i.test(part))return part;
      const action=part.split(/(?:, | as | because | since | to (?:get|be) )/i)[0];
      return (action!==part&&!timing.test(action)&&/^(?:schedule|finish|complete|reserve|allocate|prioritize)\b/i.test(action)?action+'. ':'')+'Payment timing is unspecified.';
    }).join('\n');
  }
  if (/\bbooked\b/i.test(question) && !/\b(?:guaranteed|prepaid|received payment|payment terms|nonrefundable)\b/i.test(question)) {
    // A booked time slot supports a scheduling recommendation, not a collection guarantee.
    const segments=answer.split(/(?<=[.!?])(?=\s)|\n/);
    const guarantee=/\b(?:guaranteed (?:revenue|income|cash)|secures? (?:the )?(?:contracted |confirmed )?(?:income|revenue) (?:today|immediately))\b/i;
    if(segments.some(part=>guarantee.test(part))){
      let clarified=false;
      answer=segments.map(part=>{
        if(!guarantee.test(part))return part;
        if(clarified)return '';
        clarified=true;
        return 'Protect the booked work. Payment timing and collection depend on the agreed terms.';
      }).filter(part=>part.trim()).map(part=>part.trim()).join('\n');
    }
  }
  const unsigned = /\b(?:unsigned|prospect|not signed|hasn['’]t signed|no signed|nothing is booked)\b/i.test(question);
  const asksForBalance = /\b(?:available|spendable|remaining) cash\b|\bcash (?:is )?available\b/i.test(question);
  const reportedBalance = /(?:\b(?:opening|starting|bank|cash|account|current) balance\b.{0,20}[$£€₹]?\s*\d|\b(?:have|had)\s*[$£€₹]\s*\d[\d,.]*\s+(?:in (?:the |my |our )?(?:bank|account)|on hand))/i.test(question);
  const onlyFlows = /\binvoic\w*\b/i.test(question) && /\bcollected\b/i.test(question);
  if (asksForBalance && onlyFlows && !reportedBalance && !/^\d+[.)]\s/m.test(question)) {
    return 'The invoice establishes an amount billed. Only the payment received is a cash inflow. If that payment is for this invoice, the remaining receivable is the invoice less the collection.\n\nIf a supplier bill is due, subtracting that payment from receipts gives the change in cash from those two movements alone. Available cash also needs your starting balance, other inflows, outflows and amounts reserved for obligations.\n\nNet profit requires earned revenue under your accounting basis and all attributable expenses. Which work has been earned, and what was your starting cash balance?';
  }
  if (/\binvoic\w*\b/i.test(question) && /\bcollected\b/i.test(question)
      && /\bearned revenue (?:of|is|equals) [^.!?\n]{0,90}\b(?:cash collected|amount invoiced)\b/i.test(answer)) {
    return 'The invoice and collection establish amounts billed and received. The outstanding receivable is the invoice less payments applied to it. To determine earned revenue, confirm which work has been delivered and the accounting basis. Net profit also requires the attributable costs. To assess spendable cash, start with the opening cash balance, add receipts, deduct cash already spent and allow for upcoming obligations.';
  }
  if (!unsigned) return answer;
  const assertion = /\b(?:this|that|the|your) (?:proposal|prospect|deal|opportunity|amount) (?:is|represents|counts as) (?:already )?(?:guaranteed (?:revenue|income)|contracted income|available cash|collected (?:revenue|cash))\b/i;
  const probability = /\b\d+(?:\.\d+)?\s*%\s*(?:chance|likelihood|probability|close rate)/i;
  if (!assertion.test(answer) && (/%/.test(question) || !probability.test(answer))) return answer;
  return 'The proposal is still an opportunity. If the client signs, use the contract terms to estimate invoicing and collection dates. Before committing an expense, compare cash already available with upcoming obligations. What has actually been collected, and when is the expense due?';
}
