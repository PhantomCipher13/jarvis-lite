import test from 'node:test';
import assert from 'node:assert/strict';
import { session } from './support/session.ts';

test('direct business recall reports revocation even with a similarly worded authorized academic note',async()=>{
  let calls=0;
  const h=session(':memory:',{generateResponse:async()=>{calls++;return 'Fixture answer';}});
  try {
    await h.send('/remember note Workshop builds lamps.');
    await h.send('/profile link 1 business');
    await h.send('/share 1 gemini');
    await h.send('/unshare 1');
    const saved=await h.send('/remember note My course covers business history.');
    const id=saved.match(/#(\d+)/)![1];
    await h.send('/profile link '+id+' academic');
    await h.send('/share '+id+' gemini');
    assert.match(await h.send('What do you know about my business?'),/without an eligible Gemini grant/);
    assert.equal(calls,0);
  } finally {h.close();}
});

test('inspecting a pending approval cannot extend the lifetime of its original hash',async()=>{
  const h=session();
  try {
    await h.send('/job note Synthetic agenda');
    const first=await h.send('/run 1');
    h.raw.exec('UPDATE action_approvals SET created=unixepoch()-575,expires=unixepoch()+25');
    const before=h.raw.prepare('SELECT hash,created,expires FROM action_approvals').get();
    assert.equal(await h.send('/run 1'),first);
    assert.deepEqual(h.raw.prepare('SELECT hash,created,expires FROM action_approvals').get(),before);
    h.raw.exec('UPDATE action_approvals SET expires=unixepoch()-1');
    const old=first.match(/\/approve 1 [a-f0-9]{64}/)![0];
    assert.match(await h.send(old),/expired/);
    assert.equal(h.raw.prepare('SELECT count(*) AS n FROM memories').get()!.n,0);
  } finally {h.close();}
});
