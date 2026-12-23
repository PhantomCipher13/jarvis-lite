import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from './support/session.ts';
import {naturalExecutive} from '../src/executive/commands.ts';

test('anchored read-only intent routes to real tasks and filters by state and priority',async t=>{
  const h=session();t.after(h.close);
  await h.send('/task add Basil | priority=low');
  await h.send('/task add Thyme | priority=high');
  const r=await h.send('Can you please show my low-priority tasks?');
  assert.match(r,/Basil/);assert.doesNotMatch(r,/Thyme/);
  await h.send('/task done 1');
  assert.match(await h.send('List my completed tasks!'),/Basil/);
  assert.doesNotMatch(await h.send('What tasks are still pending?'),/Basil/);
  await h.send('/goal add Build a herb garden');
  assert.match(await h.send('List my executive goals'),/herb garden/);
});
test('duration recognition keeps ambiguity and mixed instructions out of saved plans',()=>{
  assert.deepEqual(naturalExecutive('Could you replan my day with 2 hrs 7 mins remaining?'),['/replan','127']);
  assert.deepEqual(naturalExecutive('Plan my day for 3 hours and 5 minutes'),['/today','185']);
  for(const q of ['Plan my day with 1 hour and 92 minutes','Plan my day with 2 hours unless it rains',
    'I might replan for 32 min', 'Replan with 15 min then complete task 8','Can you cancel task 2?'])
    assert.equal(naturalExecutive(q),undefined);
});
test('exact independent sections work without inference and do not consume conditional inputs',async t=>{
  const h=session();t.after(h.close);
  assert.match(await h.send('Compute 17 times 19; Calculate 20 divided by 6; Calculate 17 minus 42'),/1\. 323\s+2\. 10\/3\s+3\. -25/);
  assert.match(await h.send('1. Calculate 81 minus 4 2. Research the current Azure free tier'),/1\. 77/);
  assert.doesNotMatch(await h.send('Assume a discount. 1. Compute 81 minus 3 2. Compute 19 plus 4'),/1\. 78/);
});
test('term boundaries avoid accidental substring attachment and preserve revocation',async t=>{
  const h=session();t.after(h.close);
  for(const text of ['Art workshop','Cart rental','Cartography lecture']){
    const reply=await h.send('/remember note '+text);
    const id=reply.match(/#(\d+)/)![1];await h.send('/share '+id+' gemini');
  }
  assert.deepEqual((await h.repo.relevant('fixture','art','gemini')).map(v=>v.text),['Art workshop']);
  await h.send('/restrict 1');
  assert.deepEqual(await h.repo.relevant('fixture','art','gemini'),[]);
});
