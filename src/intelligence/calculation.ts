// Whole-number expressions only. Matching the entire request prevents a
// calculation from consuming a question with units, conditions or other work.
export function calculate(input:string):string|undefined {
  const match=/^(?:(?:what is|calculate|compute)\s+)?(-?\d{1,9})\s*(plus|minus|times|multiplied by|divided by|[+*/×÷-])\s*(-?\d{1,9})[?!.]?$/i.exec(input.trim());
  if(!match)return;
  const a=BigInt(match[1]),b=BigInt(match[3]);
  switch(match[2].toLowerCase()){
    case '+':case 'plus':return String(a+b);
    case '-':case 'minus':return String(a-b);
    case '*':case '×':case 'times':case 'multiplied by':return String(a*b);
    default:{
      if(!b)return 'Division by zero is undefined.';
      if(a%b===0n)return String(a/b);
      let x=a<0n?-a:a,y=b<0n?-b:b;
      while(y){[x,y]=[y,x%y];}
      return String((b<0n?-a:a)/x)+'/'+String((b<0n?-b:b)/x);
    }
  }
}

/** Calculate one product's whole-unit break-even point only when every clause is understood. */
export function breakEven(input:string):string|undefined {
  if(!/\bbreak[ -]?even\b/i.test(input))return;
  const text=input.trim().toLowerCase().replace(/\s+/g,' ');
  const split=text.indexOf('. ');
  if(split<0)return;
  const clauses=text.slice(0,split).split(/,\s*(?:and )?| and /);
  if(clauses.length!==3)return;

  const priceClause=clauses[0].replace(/^(?:a|an|the) (?:fictional |synthetic )?[a-z]+ /,'');
  const priceMatch=/^(?:sells (?:an? )?[a-z]+ for|charges|(?:unit )?price(?: is|:)?) (\d{1,9})(?: per (unit|project|sale))?$/.exec(priceClause);
  const variableMatch=/^(?:spends|pays|variable costs?(?: per unit)?(?: is|:)?) (\d{1,9})(?: in variable costs?)?(?: per (unit|project|sale))?$/.exec(clauses[1]);
  const fixedMatch=/^(?:has|owes) (\d{1,9}) in fixed costs$/.exec(clauses[2])
    ?? /^(?:has )?fixed (?:monthly )?costs?(?: of| are|:)? (\d{1,9})$/.exec(clauses[2]);
  if(!priceMatch || !variableMatch || !fixedMatch)return;
  if(!variableMatch[2] && !clauses[1].startsWith('variable cost'))return;
  if(priceMatch[2] && variableMatch[2] && priceMatch[2]!==variableMatch[2])return;

  const request=text.slice(split+2).replace(/[.?!]$/,'');
  const [objective,detail,...others]=request.split(/[?.,] /);
  if(others.length || (detail && !/^show(?:ing)? (?:the )?(?:arithmetic|work|contribution)(?: and round (?:up|in the safe direction))?$/.test(detail)))return;
  const volume=/^how many (?:whole )?(?:sales|units|projects) (?:are required to |are needed to |to )?break[ -]?even$/;
  const direct=/^(?:calculate|find|compute) (?:the )?(?:contribution per (?:sale|unit|project) and )?break[ -]?even(?: (?:sales|units|projects))?$/;
  if(!volume.test(objective) && !direct.test(objective))return;

  const price=BigInt(priceMatch[1]), variable=BigInt(variableMatch[1]), fixed=BigInt(fixedMatch[1]);
  const margin=price-variable;
  const contribution='Contribution per sale = '+price+' − '+variable+' = '+margin+'.';
  if(fixed===0n)return contribution+' Zero sales cover zero fixed costs.';
  if(margin<=0n)return contribution+' No sales volume covers the fixed costs at this contribution.';
  const count=(fixed+margin-1n)/margin;
  const tenths=fixed*10n/margin;
  const exactTenths=(fixed*10n)%margin===0n;
  const ratio=fixed%margin===0n ? String(count) : exactTenths ? (tenths/10n)+'.'+(tenths%10n) : fixed+' / '+margin;
  return contribution+'\nBreak-even volume = '+ratio+'. Minimum whole sales = '+count+
    '. At that volume the contribution after fixed costs is '+(count*margin-fixed)+'.';
}
