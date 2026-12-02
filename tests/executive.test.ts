import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { session } from './support/session.ts';

test('academic and client work, manual commitments, deadlines, dependency and interruption fit the available time',async()=>{
  const h=session();
  try{
    await h.send('/task add Assignment outline | due=2037-01-13 | minutes=45 | priority=high');
    await h.send('Add task: Client website | project=Demo | minutes=70 | after=1');
    await h.send('/task add Outreach | minutes=100');
    await h.send('/commitment 2037-01-12 10:00-10:30 Family walk');
    const plan=await h.send('/today 2037-01-12 09:00-12:00');
    assert.match(plan,/Confirmed 10:00–10:30 Family walk/);
    assert.match(plan,/09:00–09:45 #1/);assert.match(plan,/10:30–11:40 #2/);assert.match(plan,/Deferred #3/);
    assert.match(await h.send('/task edit 1 | after=2'),/cyclic/);
    assert.match(await h.send('/tasks open | project=Demo'),/Client website/);
    await h.send('Complete task 1');
    const revision=await h.send('/replan 2037-01-12 10:30-11:30');assert.match(revision,/Replanned from/);assert.match(revision,/Deferred #2/);assert.doesNotMatch(revision,/Suggested.*#1/);
    assert.match(await h.send('/reviewday'),/Recorded completions 1/);
    assert.match(await h.send('/task done 2','other'),/No task/);
  }finally{h.close();}
});
test('goals and milestone progress survive restart and link to recorded task completions',async()=>{
  const path=join(mkdtempSync(join(tmpdir(),'executive-test-')),'state.sqlite');
  const one=session(path);
  await one.send('/goal add Test local demand | due=2037-02-01');
  await one.send('/milestone add 1 Interview volunteers | target=3');
  await one.send('/task add Run an interview | milestone=2');one.close();
  const h=session(path);
  try{
    assert.match(await h.send('/tasks'),/Run an interview/);
    assert.match(await h.send('/goal show 1'),/recorded 0\/3.*0\/1 done/);
    await h.send('/task done 3');await h.send('/milestone progress 2 1');
    assert.match(await h.send('/goal show 1'),/recorded 1\/3.*1\/1 done/);
    assert.match(await h.send('/goals'),/Test local demand/);
    assert.equal(h.raw.prepare('SELECT share_provider FROM memories').get()!.share_provider,null);
  }finally{h.close();}
});
test('reminders remain local, idempotent and timezone aware, including pause and task cancellation',async()=>{
  const h=session();
  try{
    await h.send('/task add Submit assignment');assert.match(await h.send('/planning'),/Asia\/Kolkata/);
    await h.send('/planning timezone Europe/Paris');await h.send('/planning buffer 20');
    const cmd='/reminder 1 2037-04-02T12:30:00+02:00';await h.send(cmd);await h.send(cmd);
    const r=h.raw.prepare('SELECT *,count(*) n FROM task_reminders').get()!;
    assert.equal(r.n,1);assert.equal(r.timezone,'Europe/Paris');assert.equal(r.due_at,Date.parse('2037-04-02T10:30:00Z')/1000);
    await h.send('/reminder 1 pause');assert.equal(h.raw.prepare('SELECT state FROM task_reminders').get()!.state,'paused');
    await h.send('/task cancel 1');assert.equal(h.raw.prepare('SELECT state FROM task_reminders').get()!.state,'cancelled');
    assert.match(await h.send('/planning timezone Unknown/Nowhere'),/Unknown IANA/);
  }finally{h.close();}
});
test('approved task tool creates exactly the proposed task, without inference',async()=>{
  const h=session();try{
    await h.send('/job task Outline a chapter');
    const cmd=(await h.send('/run 1')).match(/\/approve 1 [a-f0-9]{64}/)![0];
    await h.send(cmd);await h.send(cmd);
    const r=h.raw.prepare('SELECT title,count(*) n FROM executive_tasks').get()!;
    assert.equal(r.n,1);assert.equal(r.title,'Outline a chapter');
  }finally{h.close();}
});
