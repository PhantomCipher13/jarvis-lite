import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from './support/session.ts';
import {jobCommand} from '../src/agent/jobs.ts';

test('an unresolved input parks durably, independent work finishes, and resumption preserves approval',async()=>{
  const h=session();try{
    const prompt=await h.send('/job task | profile academic');
    assert.match(prompt,/exact task title/);assert.match(prompt,/independent profile check/);
    assert.match(await h.send('/run 1'),/parked/);
    h.raw.exec('UPDATE executive_jobs SET expires=1');await h.repo.cleanup();
    assert.match(await h.send('/run 1'),/Parked/);
    assert.match(await h.send('/answerjob 1 Synthetic assignment','other'),/No open question/);
    assert.match(await h.send('/jobs 1'),/profile.status · completed/);
    assert.match(await h.send('/answerjob 1 Synthetic assignment'),/Input recorded/);
    const approval=(await h.send('/run 1')).match(/\/approve 1 [a-f0-9]{64}/)![0];
    assert.equal(h.raw.prepare('SELECT count(*) n FROM executive_tasks').get()!.n,0);
    await h.send(approval);await h.send(approval);assert.equal(h.raw.prepare('SELECT count(*) n FROM executive_tasks').get()!.n,1);
  }finally{h.close();}
});
test('prepared manual lookup survives interruption before delivery staging without another provider call',async()=>{
  const h=session();try{
    await h.send('/job research Public park hours');
    const claim=await h.repo.claim('fixture',100);assert.equal(claim.kind,'work');let calls=0;
    await jobCommand('/run','1',claim.lease,h.repo,undefined,{research:async()=>{calls++;return 'Synthetic verified result';}});
    await h.repo.release(claim.lease);h.raw.exec('UPDATE executive_jobs SET lease_until=0');
    assert.match(await h.send('/run 1'),/Synthetic verified result.*completed/s);assert.equal(calls,1);
    const row=h.raw.prepare('SELECT searches_reserved,prepared_public,cursor FROM executive_jobs').get()!;
    assert.equal(row.searches_reserved,1);assert.equal(row.prepared_public,null);assert.equal(row.cursor,1);
  }finally{h.close();}
});
