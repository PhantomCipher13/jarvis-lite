import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from './support/session.ts';
import {tick} from '../src/scheduling/engine.ts';
import {ResearchCache} from '../src/research/cache.ts';

test('focus uses distinct plan dates and explicit reports, excludes restricted goals and protects rest',async()=>{
  const h=session();try{
    assert.match(await h.send('/focus'),/off/);await h.send('/focus on');
    assert.match(await h.send('/focus'),/attendance unknown/);
    await h.send('/task add Review design | minutes=90 | priority=high | due=2037-02-01');
    await h.send('/commitment 2037-01-30 09:00-10:00 Rest');
    for(const day of ['2037-01-30','2037-01-30','2037-01-31'])await h.send('/today '+day+' 09:00-10:00');
    await h.send('/goal add Synthetic goal A | due=2037-02-01');await h.send('/goal add Synthetic goal B | due=2037-02-01');
    const before=await h.send('/focus');assert.match(before,/on 2 dates/);assert.match(before,/2 on 2037-02-01/);assert.match(before,/rest and family/);
    const goal=h.raw.prepare('SELECT min(id) id FROM executive_goals').get()!.id;await h.send('/restrict '+goal);
    assert.doesNotMatch(await h.send('/focus'),/2 on 2037-02-01/);
    h.raw.exec("UPDATE commitments SET day='2001-01-01'");
    const id=h.raw.prepare('SELECT id FROM commitments').get()!.id;
    await h.send('/focus missed '+id);assert.match(await h.send('/focus'),/Owner-reported missed commitments: #/);
    assert.match(await h.send('/focus','other'),/off/);
  }finally{h.close();}
});
test('emergency stop during preparation blocks dispatch and leaves interactive planning available',async()=>{
  const h=session();const env={DB:h.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'};
  try{
    await h.send('/schedule once 2037-01-01T08:00Z reminder Synthetic','1');await h.send('/notifications on','1');
    let sends=0;const send=async()=>{sends++;return Response.json({ok:true});};
    await tick(env,send,()=>Date.parse('2037-01-01T08:00Z')/1000,async()=>{
      await h.send('/proactive stop','1');return 'Synthetic';
    });
    await h.send('/notifications on','1');assert.match(await h.send('/proactive','1'),/Emergency stop on/);
    assert.match(await h.send('/task add Synthetic note','1'),/created/);assert.equal(sends,0);
  }finally{h.close();}
});
test('daily dispatch limit counts ambiguous sends, and unknown outcomes cannot be manually retried',async()=>{
  const h=session();const env={DB:h.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'};
  try{
    for(const text of ['A','B'])await h.send('/schedule once 2037-01-01T08:00Z reminder '+text,'1');
    await h.send('/notifications on','1');await h.send('/proactive limit 1','1');
    let n=0;const send=async()=>{n++;throw Error('unacknowledged');};
    for(let i=0;i<2;i++)await tick(env,send,()=>Date.parse('2037-01-01T08:00Z')/1000);
    assert.equal(n,1);assert.match(await h.send('/proactive retry 1','1'),/Only a known/);
    assert.match(await h.send('/proactive jobs','1'),/Daily notification limit reached/);
  }finally{h.close();}
});
test('eligible pre-dispatch failure receives one manual local retry only',async()=>{
  const h=session();try{
    await h.send('/schedule once 2037-01-01T08:00Z reminder A','1');await h.send('/notifications on','1');
    h.raw.exec("UPDATE schedules SET enabled=0,last_result='failed';INSERT INTO schedule_runs(schedule,owner,due,state,attempts,started) SELECT id,owner,next_at,'failed',2,unixepoch() FROM schedules");
    assert.match(await h.send('/proactive retry 1','1'),/retry queued/);
    let n=0;await tick({DB:h.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'},async()=>{n++;return Response.json({ok:true});},()=>Date.parse('2037-01-01T08:00Z')/1000);
    assert.equal(n,1);assert.match(await h.send('/proactive retry 1','1'),/Only a known/);
  }finally{h.close();}
});
test('bounded maintenance drains expired cache in pages and retains permanent decisions',async()=>{
  const h=session();try{
    for(let i=0;i<70;i++)h.raw.prepare("INSERT INTO research_cache VALUES('fixture',?,'synthetic',0,1)").run(String(i));
    const cache=new ResearchCache(h.db);await cache.cleanup();assert.equal(h.raw.prepare('SELECT count(*) n FROM research_cache').get()!.n,6);
    await h.send('/remember decision Keep a permanent record');
    await h.send('/job task Synthetic item');h.raw.exec('UPDATE executive_jobs SET expires=1+unixepoch()-60');
    await h.repo.cleanup();assert.equal(h.raw.prepare('SELECT state FROM executive_jobs').get()!.state,'failed');
    assert.equal(h.raw.prepare("SELECT count(*) n FROM memories WHERE category='decision' AND archived IS NULL").get()!.n,1);
  }finally{h.close();}
});
