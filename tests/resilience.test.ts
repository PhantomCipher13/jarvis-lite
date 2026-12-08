import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openTestDb} from './support/sqlite.ts';
import {workersProvider,publicEnvelope} from '../src/providers/workers.ts';
import {TemporaryModelError} from '../src/providers/types.ts';

const publicRequest={system:'Fixture system',messages:[{role:'user' as const,text:'Explain gravity'}],publicQuestion:'Explain gravity',maxOutputTokens:100};
test('Workers binding timeout aborts local waiting and keeps untrusted payloads out of fallback',async()=>{
  let signal:AbortSignal|undefined;
  const adapter=workersProvider({run:async(_model,_input,options)=>{signal=options?.signal;return new Promise(()=>{});}},Date.now()+35);
  await assert.rejects(adapter.generateResponse(publicRequest),TemporaryModelError);assert.equal(signal?.aborted,true);
  assert.equal(publicEnvelope({...publicRequest,attachedRecords:1}),undefined);
  assert.equal(publicEnvelope({...publicRequest,purpose:'review'}),undefined);
  assert.equal(publicEnvelope({...publicRequest,messages:[{role:'user',text:'Calendar busy 12:00'}]}),undefined);
  const envelope=publicEnvelope(publicRequest)!;assert.doesNotMatch(envelope.system,/Fixture system/);
  assert.deepEqual(envelope.messages,publicRequest.messages);
});
test('populated 0016 upgrade retains historic usage, owner restrictions and no new provider grants',()=>{
  const dir=mkdtempSync(join(tmpdir(),'jarvis-model-upgrade-')),path=join(dir,'fixture.sqlite');
  try{
    const old=openTestDb(path,'0016_calendar_access.sql');
    old.raw.exec(`INSERT INTO provider_usage VALUES('7',3,100,'model',120);
      INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,restricted) VALUES('7',16,'note','Synthetic',1,2,'owner',1);
      INSERT INTO voice_preferences VALUES('7','text');`);
    const memory=old.raw.prepare('SELECT * FROM memories').get();old.close();
    const next=openTestDb(path);
    try{
      assert.deepEqual({...next.raw.prepare('SELECT * FROM provider_usage').get()},{owner:'7',update_id:3,created_at:100,kind:'model',output_tokens:120,provider:null,units:0,outcome:null,elapsed_ms:null,reported_input:null,reported_output:null});
      assert.deepEqual(next.raw.prepare('SELECT * FROM memories').get(),memory);
      assert.equal(next.raw.prepare("SELECT mode FROM voice_preferences WHERE owner='7'").get()?.mode,'text');
      assert.equal(next.raw.prepare('SELECT count(*) n FROM inference_consent').get()?.n,0);
      assert.deepEqual(next.raw.prepare('PRAGMA foreign_key_check').all(),[]);
    }finally{next.close();}
  }finally{rmSync(dir,{recursive:true,force:true});}
});
