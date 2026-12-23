// Offline executable outcomes only. Every case has fresh synthetic state.
import {session} from '../tests/support/session.ts';

const cases=[
  ['Could you list my pending tasks?',/No matching tasks/],
  ['What tasks do I still have open?',/No matching tasks/],
  ['Show me my high priority tasks.',/No matching tasks/],
  ['What are my active goals?',/No active executive goals/],
  ['Please plan my day for 1 hour and 15 minutes.',/Available after commitments and buffer: 60 min/],
  ['Replan with 55 mins left.',/Available after commitments and buffer: 40 min/],
  ['Calculate 77 divided by 11 and calculate 13 times 9',/1\. 7\s+2\. 117/],
  ['1. Compute 42 minus 9 2. What is 8 divided by 3?',/1\. 33\s+2\. 8\/3/],
  ['What is 36 plus 4? Compute 9 times 11.',/1\. 40\s+2\. 99/],
  ['Calculate 20 divided by 0',/undefined/],
  ['How should I compare two offers? Keep this local.',/kept this request local/],
  ['Calculate 49 times 7',/^343$/],
];
let pass=0;
const started=performance.now();
for(const [prompt,expected] of cases){
  const h=session();
  try{
    // Keep relative windows away from local midnight at every CI run.
    const offset=(new Date().getUTCHours()+6)%24-12;
    h.raw.prepare('INSERT INTO planner_settings(owner,timezone) VALUES(?,?)')
      .run('fixture','Etc/GMT'+(offset>=0?'+':'')+offset);
    const response=await h.send(prompt);
    const ok=expected.test(response);
    pass+=Number(ok);
    console.log(JSON.stringify({prompt,response,ok}));
  }finally{h.close()}
}
console.log('Offline behavior '+pass+'/'+cases.length+' in '+Math.round(performance.now()-started)+' ms including setup. No provider configured.');
if(pass!==cases.length)process.exitCode=1;
