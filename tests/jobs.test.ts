import test from 'node:test';
import assert from 'node:assert/strict';
import { session } from './support/session.ts';
import { jobCommand } from '../src/agent/jobs.ts';
import { policy, validStep } from '../src/agent/tools.ts';

test('registry rejects invalid input, forged permissions and external writes',()=>{
  assert.equal(validStep({tool:'constructor',input:'x'}),false);
  assert.equal(validStep({tool:'profile.status',input:'other'}),false);
  assert.equal(validStep({tool:'plan.suggest',input:'x',owner:'elsewhere'}),false);
  assert.equal(policy({tool:'memory.note',input:'one'},false,true),'denied');
  assert.equal(policy({tool:'external.write',input:'one'},true,true),'disabled');
  assert.equal(policy({tool:'high-impact',input:'one'},true,true),'disabled');
});
test('adversarial model plans cannot select tools or grant permissions',async()=>{
  const h=session(':memory:',{generateResponse:async()=>'[{"tool":"external.write","input":"do it"}]'});
  try{
    const reply=await h.send('/job prepare assignment');assert.match(reply,/Local planning template/);assert.doesNotMatch(reply,/external.write/);
    assert.match(await h.send('/run 1','other'),/No such job/);
    assert.match(await h.send('/run 1'),/pending/);assert.match(await h.send('/run 1'),/completed/);
    assert.equal(h.raw.prepare('SELECT count(*) n FROM memories').get()!.n,0);
  }finally{h.close();}
});
test('approvals bind exact payload, owner, expiry and apply the local mutation only once',async()=>{
  const h=session();
  try{
    await h.send('/job note Draft meeting agenda'); const grant=async()=>(await h.send('/run 1')).match(/\/approve 1 [\da-f]{64}/)![0];
    let cmd=await grant();
    assert.match(await h.send(cmd,'other'),/No such/);
    h.raw.exec("UPDATE executive_jobs SET steps='[{\"tool\":\"memory.note\",\"input\":\"altered\"}]'");
    assert.match(await h.send(cmd),/incorrect/);cmd=await grant();
    h.raw.exec('UPDATE action_approvals SET expires=1'); assert.match(await h.send(cmd),/expired/);
    const expired=cmd;cmd=await grant();assert.notEqual(cmd,expired);assert.match(await h.send(expired),/incorrect/);assert.match(await h.send(cmd),/Saved an unshared/);assert.match(await h.send(cmd),/completed/);
    assert.equal(h.raw.prepare('SELECT count(*) n FROM memories WHERE share_provider IS NULL').get()!.n,1);
    assert.ok(h.raw.prepare('SELECT used FROM action_approvals').get()!.used);
  }finally{h.close();}
});
test('a single step claim wins, an interrupted local read can resume, cancellation is terminal',async()=>{
  const h=session();
  try{
    await h.send('/job plan a meeting');const claim=await h.repo.claim('fixture',100);
    assert.equal(claim.kind,'work');
    const args=['/run','1',claim.lease,h.repo] as const;
    const replies=await Promise.all([jobCommand(...args),jobCommand(...args)]);
    assert.equal(replies.filter(r=>r?.changes?.writes?.length).length,1);
    await h.repo.release(claim.lease);
    h.raw.exec('UPDATE executive_jobs SET lease_until=0');
    assert.match(await h.send('/run 1'),/completed/);
    await h.send('/job note Another note');
    const id=h.raw.prepare('SELECT max(id) n FROM executive_jobs').get()!.n;
    assert.match(await h.send('/canceljob '+id),/cancelled/);assert.match(await h.send('/run '+id),/cancelled/);
  }finally{h.close();}
});
test('interrupted external lookup is never automatically repeated',async()=>{
  const h=session();
  try{
    await h.send('/job research Public university hours');
    h.raw.exec("UPDATE executive_jobs SET state='running',attempts=1,lease_until=0");
    assert.match(await h.send('/run 1'),/unknown.*No automatic replay/);
    assert.match(await h.send('/jobs'),/partially completed/);
  }finally{h.close();}
});
