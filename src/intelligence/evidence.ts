const stages = [
  'Track financial stages separately. A prospect or unsigned proposal is an opportunity. A signed contract is a commitment subject to its terms. An invoice is a receivable. A payment is cash collected.',
  'Separate expenses, net profit and available cash. Derive spendable cash only from an opening balance, actual cash movements and obligations. Profit requires earned revenue and attributable costs.',
  'Use conditional forecasts. Never assign a close probability, margin or cost without supporting data. Identify the missing assumption that would change the decision.',
  'Report observed behavior separately from hypotheses about motivation. Ask a neutral question before interpreting an unexplained action.'
].join(' ');

export function evidenceDiscipline(question:string) {
  return /\b(?:booked|prospects?|proposals?|clients?|contracts?|cash|profit|invoic\w*|paid|payments?|expenses?|revenue|forecasts?|sales|income)\b/i.test(question)
    ? stages+' A booking alone establishes neither the collection date nor guaranteed cash. Explain the time tradeoff without inventing payment terms.' : '';
}

// Withhold an explicit contradiction even when it appears in an otherwise plausible draft.
export function checkedAdvice(question:string, answer:string):string {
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
