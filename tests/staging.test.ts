import test from 'node:test';
import assert from 'node:assert/strict';
import { session } from './support/session.ts';
import { jobCommand } from '../src/agent/jobs.ts';

test('a failed import rolls back earlier records and preserves its confirmable preview',async()=>{
  const h=session();
  try{
    const preview=await h.send('/import [{"category":"note","text":"First synthetic item"},{"category":"note","text":"Second synthetic item"}]');
    const confirm=preview.match(/\/import confirm [\da-f-]+/)![0];
    h.raw.exec("CREATE TRIGGER simulate_full BEFORE INSERT ON memories WHEN NEW.text='Second synthetic item' BEGIN SELECT RAISE(ABORT,'fixture storage full'); END");
    await assert.rejects(h.send(confirm),/fixture storage full/);
    assert.equal(h.raw.prepare('SELECT count(*) n FROM memories').get()!.n,0);
    assert.equal(h.raw.prepare('SELECT count(*) n FROM import_previews').get()!.n,1);
  }finally{h.close();}
});
test('public job failures record a terminal explanation without recording a successful search',async()=>{
  for(const message of ['local budget exhausted','provider timed out']){
    const h=session();try{
      await h.send('/job research Public park opening hours');
      const claim=await h.repo.claim('fixture',99);assert.equal(claim.kind,'work');
      let attempts=0;
      const r=await jobCommand('/run','1',claim.lease,h.repo,undefined,{research:async()=>{attempts++;throw Error(message);}});
      assert.ok(r);await h.repo.stage(claim.lease,r.text,r.changes);await h.repo.complete(claim.lease);
      assert.equal(attempts,1);
      const job=h.raw.prepare('SELECT state,cursor,results FROM executive_jobs').get()!;
      assert.deepEqual({...job},{state:'failed',cursor:0,results:'[]'});
    }finally{h.close();}
  }
});
