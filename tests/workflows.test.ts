import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from './support/session.ts';
import {tick} from '../src/scheduling/engine.ts';
import {ExecutionBudget,limits} from '../src/intelligence/budget.ts';
import {definition,registry} from '../src/scheduling/workflows.ts';

const due=Date.parse('2037-05-05T08:00Z')/1000;
const command='/schedule once 2037-05-05T08:00Z research Cloudflare D1 limits';
function fixture(){
  const h=session();
  const env={DB:h.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture',TAVILY_API_KEY:'fixture',MAX_SEARCHES_PER_DAY:'2'};
  const outbound:{host:string;body:Record<string,unknown>}[]=[];
  const fake:typeof fetch=async (url,init)=>{
    const host=new URL(String(url)).hostname;
    outbound.push({host,body:JSON.parse(String(init?.body))});
    if(host==='api.telegram.org')return Response.json({ok:true});
    assert.equal(host,'api.tavily.com');return Response.json({results:[{title:'D1 limits',url:'https://docs.example.org/d1',content:'Cloudflare D1 limits depend on plan and database size.',score:0.99}]});
  };
  return {...h,env,outbound,cmd:(s:string)=>h.send(s,'1'),run:()=>tick(env,fake,()=>due)};
}
test('workflow contracts cap work and external lookup requires explicit safe public input',async()=>{
  const h=fixture();try{
    assert.equal(definition('constructor'),undefined);
    for(const d of Object.values(registry)){assert.equal(d.maxModelCalls,0);assert.ok(d.maxProviderCalls<=1);assert.equal(d.steps.length,2);}
    await h.cmd('/remember note Unrelated synthetic background');
    assert.match(await h.cmd(command.replace('Cloudflare D1 limits','my private project')),/Invalid workflow input/);
    assert.match(await h.cmd(command),/Schedule #/);await h.cmd('/notifications on');
    await Promise.all([h.run(),h.run()]);await h.run();
    const searches=h.outbound.filter(e=>e.host==='api.tavily.com');assert.equal(searches.length,1);
    assert.equal(searches[0].body.query,'Cloudflare D1 limits site:developers.cloudflare.com');assert.doesNotMatch(JSON.stringify(searches),/synthetic background/i);
    assert.equal(h.outbound.filter(e=>e.host==='api.telegram.org').length,1);
    assert.equal(h.raw.prepare("SELECT count(*) n FROM provider_usage WHERE kind='search' AND update_id<0").get()!.n,1);
    assert.equal(h.raw.prepare('SELECT state FROM schedule_runs').get()!.state,'sent');
  }finally{h.close();}
});
test('an interrupted public read stays unknown; a durable prepared result resumes only delivery',async()=>{
  for(const state of ['prepared','searching']){
    const h=fixture();try{
      await h.cmd(command);await h.cmd('/notifications on');
      h.raw.prepare("INSERT INTO schedule_runs(schedule,owner,due,state,attempts,started,prepared_text,work_result) VALUES(1,'1',?,?,1,?,?,?)").run(due,state,due,state==='prepared'?'Synthetic public excerpt':null,state==='prepared'?'public lookup returned':'');
      await h.run();await h.run();
      assert.equal(h.outbound.filter(e=>e.host==='api.tavily.com').length,0);
      assert.equal(h.outbound.length,state==='prepared'?1:0);
      assert.equal(h.raw.prepare('SELECT state FROM schedule_runs').get()!.state,state==='prepared'?'sent':'unknown');
    }finally{h.close();}
  }
});
test('shared provider quota and disabled notifications stop outbound research',async()=>{
  const h=fixture();try{
    await h.cmd(command);await h.run();assert.equal(h.outbound.length,0);
    await h.cmd('/notifications on');h.env.MAX_SEARCHES_PER_DAY='0';
    await h.run();await h.run();assert.equal(h.outbound.length,0);
    assert.equal(h.raw.prepare('SELECT state FROM schedule_runs').get()!.state,'quota');
  }finally{h.close();}
});

test('scheduled lookup leaves capacity for an interactive search on the same owner ledger',async()=>{
  const h=fixture();try{
    await h.cmd(command);await h.cmd(command);await h.cmd('/notifications on');
    await h.run();await h.run();
    assert.equal(h.outbound.filter(e=>e.host==='api.tavily.com').length,1);
    assert.equal(h.raw.prepare("SELECT count(*) n FROM schedule_runs WHERE state='quota'").get()!.n,1);
    const claim=await h.repo.claim('1',100);assert.equal(claim.kind,'work');
    const budget=new ExecutionBudget(h.db,claim.lease,limits(h.env));
    assert.equal(await budget.research({research:async()=> 'interactive result'}).research('Public sample'),'interactive result');
    assert.equal(h.raw.prepare("SELECT count(*) n FROM provider_usage WHERE kind='search'").get()!.n,2);
  }finally{h.close();}
});
