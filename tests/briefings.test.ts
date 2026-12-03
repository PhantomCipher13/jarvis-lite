import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from './support/session.ts';
import {summary} from '../src/executive/briefings.ts';
import {tick} from '../src/scheduling/engine.ts';

test('empty and restricted summaries stay local and separate missing time from recorded commitments',async()=>{
  const h=session(':memory:',{generateResponse:async()=>{throw Error('provider offline');}});
  try{
    assert.match(await h.send('/briefing'),/Available time unknown/);
    await h.send('/goal add Synthetic protected objective');await h.send('/restrict 2');
    await h.send('/task add Other owner item','other');
    for(const cmd of ['/briefing','/evening','/weekly','/unfinished'])assert.doesNotMatch(await h.send(cmd),/protected objective|Other owner item/);
    await h.send('/obstacle Supplier sample delayed');assert.match(await h.send('/evening'),/Supplier sample delayed/);
  }finally{h.close();}
});
test('revised capacity, deadline conflict, completed work, projects and bounded priority list use stored facts',async()=>{
  const h=session();try{
    await h.send('/task add Assignment | project=Academic | minutes=40 | due=2037-01-12');
    await h.send('/task add Build page | project=Software | minutes=75 | due=2037-01-12');
    await h.send('/task add Quote samples | project=Business | after=1');
    await h.send('/commitment 2037-01-12 10:00-10:30 Family time');
    await h.send('/today 2037-01-12 09:00-12:00');
    const at=new Date('2037-01-12T03:30Z');
    const first=await summary(h.db,'fixture','briefing',at);
    assert.match(first,/2 deadlines/);assert.match(first,/09:00–12:00/);assert.match(first,/Family time/);
    await h.send('/task done 1');await h.send('/replan 2037-01-12 10:30-11:00');
    const revised=await summary(h.db,'fixture','briefing',at);
    assert.match(revised,/Deferred 2/);assert.doesNotMatch(revised,/Suggested priorities:[^\n]*Assignment/);
    assert.match(await h.send('/weekly'),/Recorded completions.*Assignment/);
  }finally{h.close();}
});
test('overlapping briefing ticks send one deterministic owner-only summary',async()=>{
  const h=session();try{
    await h.send('/schedule once 2037-01-12T09:00Z briefing','1');await h.send('/notifications on','1');
    const replies:string[]=[];const env={DB:h.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'};
    const send:typeof fetch=async (_,init)=>{replies.push(JSON.parse(String(init?.body)).text);return Response.json({ok:true});};
    await Promise.all([1,2].map(()=>tick(env,send,()=>Date.parse('2037-01-12T09:00Z')/1000)));
    assert.equal(replies.length,1);assert.match(replies[0],/Open tasks 0/);
  }finally{h.close();}
});
