import assert from 'node:assert/strict';
import test from 'node:test';
import {session} from './support/session.ts';
import {tick} from '../src/scheduling/engine.ts';

test('pause during preparation wins the final delivery gate; notification with lost acknowledgement never replays',async()=>{
  for(const scenario of ['pause','lost acknowledgement']){
    const h=session();try{
      await h.send('/schedule once 2037-05-05T08:00Z reminder Synthetic notice','1');
      await h.send('/notifications on','1');
      const env={DB:h.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'};
      const clock=()=>Date.parse('2037-05-05T08:00Z')/1000;
      let sends=0;
      const send:typeof fetch=async()=>{sends++;throw Error('simulated acknowledgement loss');};
      await tick(env,send,clock,async()=>{
        if(scenario==='pause')await h.send('/schedule pause 1','1');
        return 'Synthetic notice';
      });
      await tick(env,send,clock);
      assert.equal(sends,scenario==='pause'?0:1);
      assert.equal(h.raw.prepare('SELECT state FROM schedule_runs').get()!.state,scenario==='pause'?'skipped':'unknown');
    }finally{h.close();}
  }
});
test('an owner removed from the allowlist cannot receive an existing scheduled briefing',async()=>{
  const h=session();try{
    await h.send('/schedule once 2037-05-05T08:00Z briefing','1');await h.send('/notifications on','1');
    let sends=0;
    await tick({DB:h.db,TELEGRAM_OWNER_IDS:'2',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'},async()=>{sends++;return Response.json({ok:true});},()=>Date.parse('2037-05-05T08:00Z')/1000);
    assert.equal(sends,0);assert.equal(h.raw.prepare('SELECT count(*) n FROM schedule_runs').get()!.n,0);
  }finally{h.close();}
});

test('a recurring schedule paused during preparation can resume on its next occurrence',async()=>{
  const h=session();try{
    await h.send('/schedule daily 2037-05-05T08:00Z briefing','1');await h.send('/notifications on','1');
    const env={DB:h.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'};
    const due=Date.parse('2037-05-05T08:00Z')/1000;
    await tick(env,async()=>{throw Error('unexpected send');},()=>due,async()=>{
      await h.send('/schedule pause 1','1');return 'Paused read';
    });
    assert.match(await h.send('/schedule resume 1','1'),/next occurrence/);
    assert.equal(h.raw.prepare('SELECT next_at FROM schedules').get()!.next_at,due+86400);
  }finally{h.close();}
});
