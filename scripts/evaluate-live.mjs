// Bounded synthetic live-provider comparison. No production data or bot messages.
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const source=path.resolve(import.meta.dirname,'..');
const {handle}=await import(pathToFileURL(path.join(source,'src/index.ts')));
const {openTestDb}=await import(pathToFileURL(path.join(source,'tests/support/sqlite.ts')));
const {GeminiProvider}=await import(pathToFileURL(path.join(source,'src/providers/gemini.ts')));
const keys=process.env;
if(!keys.GEMINI_API_KEY||!keys.TAVILY_API_KEY)throw Error('Provide the eligible Gemini and Tavily keys in the process environment.');
const label=process.argv[2]||'baseline';
if(!/^[a-z0-9-]+$/.test(label))throw Error('Invalid label');
const results=[],attempts=[];
let external=0;
const budgetedFetch=async (url,init)=>{
  const host=new URL(url).hostname;
  if(!['generativelanguage.googleapis.com','api.tavily.com'].includes(host)||external>=18)throw Error('Evaluation external-call cap');
  external++;
  const started=performance.now();
  try{
    const response=await fetch(url,{...init,redirect:'error',signal:AbortSignal.any([init?.signal,AbortSignal.timeout(24500)].filter(Boolean))});
    const endpoint=host==='api.tavily.com'?new URL(url).pathname:undefined;
    attempts.push({provider:host==='api.tavily.com'?'tavily':'gemini',endpoint,status:response.status,headersMs:Math.round(performance.now()-started)});
    return response;
  }catch(error){
    attempts.push({provider:host==='api.tavily.com'?'tavily':'gemini',status:'transport-or-timeout',headersMs:Math.round(performance.now()-started)});
    throw error;
  }
};
const cases=[
 ['logic','All blue tiles are square. No square tile is heavy. Can a blue tile be heavy? Give the conclusion and one sentence explaining it.'],
 ['financial','A synthetic studio charges 500 per project, pays 200 in variable cost per project, and has fixed monthly costs of 900. Calculate contribution per project and break-even projects, showing the arithmetic.'],
 ['strategy','A synthetic team has four hours today. One paid delivery due tomorrow needs three hours. A speculative demo needs four hours. Recommend a feasible plan and explain the opportunity cost in under 150 words.'],
 ['memory','Explain what I am studying and what my business does.'],
 ['research','/research site:developers.cloudflare.com D1 free database storage limit'],
 ['compound','Compare spending two hours on a prototype versus interviewing a potential customer, then calculate 45 * 4. Use only these facts and keep the recommendation short.'],
 ['capability','/capabilities'],
 ['planning','/today 90'],
 ['replanning','/replan 40'],
 ['persistence','/tasks open'],
 ['arithmetic','Calculate 17 * 23'],
 ['repeat','All blue tiles are square. No square tile is heavy. Can a blue tile be heavy? Give the conclusion and one sentence explaining it.']
];
const selection=process.argv[3]||'baseline';
if(selection==='official-comparison') cases.push(['official-comparison','Using official documentation, compare Workers AI and Gemini API billing units and subscription requirements. Cite each publisher and disclose missing evidence.']);
const frozen={'final-core':'phone-acceptance','final-comparisons':'final-comparisons','final-variants':'final-variants','day1-variants':'day1-variants'};
const final=Object.hasOwn(frozen,selection);
const variants=JSON.parse(fs.readFileSync(path.join(source,'evaluation',(final?frozen[selection]:'phone-acceptance')+'.json'),'utf8'));
const heldout=final||selection==='heldout'||variants.some(row=>'heldout-'+row.id===selection);
if(!heldout&&!['suite','baseline',...cases.map(([id])=>id)].includes(selection))throw Error('Unknown case selection');
const selected=heldout ? variants.filter(row=>final||selection==='heldout'||'heldout-'+row.id===selection).map(row=>[row.id,row.question]) : cases.filter(([id])=>selection==='suite'||selection===id||(selection==='baseline'&&['logic','memory','research'].includes(id)));
for(const [id,question] of selected){
  const directory=id==='persistence'?fs.mkdtempSync(path.join(tmpdir(),'jarvis-eval-')):null;
  const databasePath=directory?path.join(directory,'tasks.sqlite'):':memory:';
  let session=openTestDb(databasePath);
  const owner='71',now=Math.floor(Date.now()/1000);
  session.raw.prepare("INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,restricted,confirmed,share_provider,details,profile_field) VALUES(?,16,'note',?, ?,?,'owner',0,1,'gemini','{}','profile')").run(owner,'OWNER PROFILE: Synthetic owner studies geometry and operates a pottery workshop.',now,now);
  const env={DB:session.db,TELEGRAM_OWNER_IDS:owner,TELEGRAM_BOT_TOKEN:'synthetic-token',TELEGRAM_WEBHOOK_SECRET:'synthetic-webhook-secret-only-1234567890',GEMINI_API_KEY:keys.GEMINI_API_KEY,TAVILY_API_KEY:keys.TAVILY_API_KEY,PRIMARY_INFERENCE:'gemini',SECONDARY_INFERENCE:'none',PROACTIVE_PAUSED:'1'};
  let seq=0,replies=[],injected=false,resuming=false,repeatSearch=false;
  const transport=async(url,init)=>{
    if(final&&id==='recovery'){
      if(resuming&&new URL(url).hostname==='api.tavily.com'){
        repeatSearch=true;
        throw Error('Repeated search blocked');
      }
      if(!resuming&&new URL(url).hostname==='generativelanguage.googleapis.com'){
        injected=true;
        return new Response('',{status:503,headers:{'Retry-After':'30'}});
      }
    }
    if(new URL(url).hostname==='api.telegram.org'){const body=JSON.parse(init.body);replies.push(body.text);return Response.json({ok:true,result:{message_id:replies.length}});}
    return budgetedFetch(url,init);
  };
  async function send(text){
    return handle(new Request('https://synthetic.invalid/telegram',{method:'POST',headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':env.TELEGRAM_WEBHOOK_SECRET},
      body:JSON.stringify({update_id:++seq,message:{date:Math.floor(Date.now()/1000),from:{id:71,is_bot:false},chat:{id:71,type:'private'},text}})}),env,transport);
  }
  if(['planning','replanning','persistence'].includes(id)){
    await send('/task add Synthetic geometry outline | minutes=45 | priority=high');
    await send('/task add Synthetic website demo | minutes=60');
    if(id==='replanning')await send('/today 90');
    if(id==='persistence'){
      session.close();
      session=openTestDb(databasePath);
      env.DB=session.db;
    }
    replies=[];
  }
  const start=performance.now(),first=external;
  let response=await send(question);
  let interruption;
  if(injected){
    interruption={initial:replies.join('\n'),elapsedMs:Math.round(performance.now()-start),outage:'simulated 503'};
    replies=[];resuming=true;
    session.raw.exec("UPDATE model_health SET cooldown_until=unixepoch()-1 WHERE provider='gemini'");
    response=await send('/continue');
    interruption.repeatedSearchAttempt=repeatSearch;
  }
  if(id==='job'){
    await send('/run 1');
    const approval=replies.at(-1)?.match(/\/approve 1 [a-f0-9]{64}/)?.[0];
    if(!approval)throw Error('Synthetic job did not produce an approval');
    await send(approval);
    await send(approval);
    replies=[];
    response=await send('/jobs 1');
    replies.push(session.raw.prepare('SELECT count(*) AS n FROM executive_tasks').get().n+' persisted task(s)');
  }
  const text=replies.join('\n');
  const rows=session.raw.prepare('SELECT kind,provider,output_tokens,outcome,elapsed_ms,reported_input,reported_output FROM provider_usage ORDER BY rowid').all();
  results.push({id,path:'local-pipeline-live-providers',question,response:text,interruption,http:response.status,elapsedMs:Math.round(performance.now()-start),externalCalls:external-first,usage:rows});
  console.log(id+' pipeline completed, HTTP '+response.status+', calls '+(external-first));
  session.close();
  if(directory){fs.unlinkSync(databasePath);fs.rmdirSync(directory);}
  if(!final&&['logic','strategy'].includes(id)&&selection!==id&&!selection.startsWith('heldout-')){
    const directStart=performance.now(),first=external;
    let usage=null;
    try{
      const model=new GeminiProvider(keys.GEMINI_API_KEY,'gemini-3.5-flash-lite',budgetedFetch);
      const answer=await model.generateResponse({system:'Answer the synthetic question concisely and accurately. Give a brief reasoning summary, no links.',messages:[{role:'user',text:question}],maxOutputTokens:1200,onUsage:(input,output)=>usage={input,output}});
      results.push({id,path:'direct-live-gemini',question,response:answer,elapsedMs:Math.round(performance.now()-directStart),externalCalls:external-first,usage});
    }catch(error){results.push({id,path:'direct-live-gemini',question,response:error?.name==='ProviderError'?error.message:'Bounded direct request failed',elapsedMs:Math.round(performance.now()-directStart),externalCalls:external-first,usage});}
  }
}
const output=path.join(source,'.wrangler/evaluations');
fs.mkdirSync(output,{recursive:true});
const out=path.join(output,'benchmark-'+label+'-'+Date.now()+'.json');
fs.writeFileSync(out,JSON.stringify({at:new Date().toISOString(),label,source:modelVersion(),external,attempts,results},null,2));
console.log('Synthetic evidence saved. Total external attempts '+external);
function modelVersion(){return JSON.parse(fs.readFileSync(path.join(source,'package.json'),'utf8')).version}
