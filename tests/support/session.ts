import assert from 'node:assert/strict';
import { openTestDb } from './sqlite.ts';
import { Repository } from '../../src/memory/repository.ts';
import { respond } from '../../src/core/commands.ts';
import { Execution } from '../../src/intelligence/runtime.ts';
import type { AIProvider } from '../../src/providers/types.ts';

export function session(path=':memory:',ai?:AIProvider){
  const store=openTestDb(path);
  const repo=new Repository(store.db);
  let sequence=Number(store.raw.prepare("SELECT coalesce(max(update_id),0) n FROM deliveries WHERE typeof(update_id)='integer' AND update_id>=0").get()!.n);
  async function send(text:string,owner='fixture'){
    const claim=await repo.claim(owner,++sequence,200,200);
    assert.equal(claim.kind,'work');
    const result=await respond(text,claim.lease,{repo,model:'fixture',ai,manifest:async()=>'Fixture runtime',trace:new Execution(),usage:async()=>'Fixture usage',clearCache:async()=>{}});
    await repo.stage(claim.lease,result.text,result.changes);
    await repo.complete(claim.lease);
    return result.text;
  }
  return {...store,repo,send};
}
