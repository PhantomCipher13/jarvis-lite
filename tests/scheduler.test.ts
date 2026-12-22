import test from 'node:test';
import assert from 'node:assert/strict';
import { session } from './support/session.ts';
import { tick } from '../src/scheduling/engine.ts';
import { following,quiet } from '../src/scheduling/time.ts';

function fixture(){
  const h=session();const at=Date.parse('2037-05-05T08:00Z')/1000;
  const env={DB:h.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'};
  const messages:string[]=[];
  const send:typeof fetch=async (_,init)=>{messages.push(JSON.parse(String(init?.body)).text);return Response.json({ok:true});};
  const cmd=(s:string)=>h.send(s,'1');
  const run=(now=at)=>tick(env,send,()=>now);
  return {...h,at,env,messages,cmd,run};
}
test('scheduler needs explicit global and per-schedule consent, claims once across overlapping invocations',async()=>{
  const h=fixture();try{
    assert.match(await h.cmd('/schedule once nonsense reminder Tea'),/YYYY/);
    await h.cmd('/schedule once 2037-05-05T13:30+05:30 reminder Tea');
    await h.run();assert.equal(h.messages.length,0);
    assert.match(await h.send('/schedule status 2','2'),/No schedule/);
    await h.cmd('/notifications on');await h.cmd('/schedule pause 2');await h.run();
    assert.equal(h.messages.length,0);await h.cmd('/schedule resume 2');
    await Promise.all([h.run(),h.run()]);await h.run(h.at+100);
    assert.deepEqual(h.messages,['Tea']);assert.match(await h.cmd('/schedule status 2'),/sent/);
  }finally{h.close();}
});
test('eligible retry is bounded, abandoned dispatch is unknown, and missed one-offs never send',async()=>{
  for(const kind of ['fail','unknown','missed','cancel','quota']){
    const h=fixture();try{
      await h.cmd('/schedule once 2037-05-05T08:00Z reminder A');await h.cmd('/notifications on');
      if(kind==='fail'){
        let count=0;for(const plus of [0,900,1800])await tick(h.env,undefined,()=>h.at+plus,async()=>{count++;throw Error('provider unavailable');});
        assert.equal(count,2);assert.match(await h.cmd('/schedule status 1'),/failed/);
      }else if(kind==='unknown'){
        h.raw.prepare("INSERT INTO schedule_runs(schedule,owner,due,state,attempts,started) VALUES(1,'1',?,'dispatching',1,?)").run(h.at,h.at);
        await h.run();assert.match(await h.cmd('/schedule status 1'),/unknown/);
      }else if(kind==='quota'){
        for(let i=1;i<=8;i++)h.raw.prepare("INSERT INTO schedule_runs(schedule,owner,due,state,attempts,started) VALUES(1,'1',?,'sent',1,?)").run(h.at-i,h.at);
        await h.run();assert.match(await h.cmd('/schedule status 1'),/quota/);
      }else if(kind==='cancel'){await h.cmd('/schedule cancel 1');await h.run();}
      else{await h.run(h.at+86401);assert.match(await h.cmd('/schedule status 1'),/missed/);}
      assert.equal(h.messages.length,0);
    }finally{h.close();}
  }
});
test('stored legacy deadline requires separate consent, then task completion suppresses delivery',async()=>{
  const h=fixture();try{
    await h.cmd('/task add Read a paper');await h.cmd('/reminder 1 2037-05-05T08:00Z');await h.cmd('/notifications on');
    await h.run();assert.equal(h.messages.length,0);
    await h.cmd('/schedule task 1');await h.cmd('/task done 1');await h.run();
    assert.equal(h.messages.length,0);
  }finally{h.close();}
});
test('daily and weekly recurrence retain local hour across daylight saving transitions; quiet hours wrap midnight',()=>{
  const start=Date.parse('2026-03-07T14:00Z')/1000;
  assert.equal(following(start,'America/New_York','daily',start),Date.parse('2026-03-08T13:00Z')/1000);
  assert.equal(following(start,'America/New_York','weekly',start),Date.parse('2026-03-14T13:00Z')/1000);
  assert.equal(quiet(15,1320,420),true);assert.equal(quiet(600,1320,420),false);
});

test('daily reminder defers during quiet hours, sends once per date and stops after cancellation',async()=>{
  const h=fixture();try{
    await h.cmd('/schedule daily 2037-05-05T13:30+05:30 reminder Synthetic break');
    await h.cmd('/notifications on');
    await h.cmd('/notifications quiet 13:00-13:45');
    await h.run();
    assert.deepEqual(h.messages,[]);
    for(const day of [0,86400]){
      const after=h.at+day+900;
      await Promise.all([h.run(after),h.run(after)]);
      await h.run(after+60);
    }
    assert.deepEqual(h.messages,['Synthetic break','Synthetic break']);
    await h.cmd('/schedule cancel 1');
    await h.run(h.at+172800+900);
    assert.equal(h.messages.length,2);
  }finally{h.close();}
});

test('morning and evening summaries work without inference, and nightly planning remains manual',async()=>{
  const h=fixture();try{
    await h.cmd('/task add Synthetic outline | minutes=30 | priority=high');
    await h.cmd('/schedule daily 2037-05-05T08:30+05:30 briefing');
    await h.cmd('/schedule daily 2037-05-05T20:30+05:30 evening');
    await h.cmd('/notifications on');
    for(const due of [h.at-5*3600,h.at+7*3600]){
      await h.run(due);await h.run(due);
    }
    assert.equal(h.messages.length,2);
    assert.match(h.messages[0],/Recorded projects/);
    assert.match(h.messages[1],/Tomorrow/);
    const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
    assert.match(await h.cmd('/today '+tomorrow+' 09:00-11:00'),/Synthetic outline/);
    assert.equal(h.raw.prepare('SELECT count(*) n FROM executive_tasks').get()!.n,1);
  }finally{h.close();}
});
