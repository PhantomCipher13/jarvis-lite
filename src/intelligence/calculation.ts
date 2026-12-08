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
