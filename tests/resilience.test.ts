import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openTestDb} from './support/sqlite.ts';
import {workersProvider,publicEnvelope} from '../src/providers/workers.ts';
import {TemporaryModelError} from '../src/providers/types.ts';
import {GeminiProvider} from '../src/providers/gemini.ts';
import {retryDelay,ModelRegistry} from '../src/providers/registry.ts';
import {ExecutionBudget,limits} from '../src/intelligence/budget.ts';
import {Repository} from '../src/memory/repository.ts';

const publicRequest={system:'Fixture system',messages:[{role:'user' as const,text:'Explain gravity'}],publicQuestion:'Explain gravity',maxOutputTokens:100};
test('Gemini uses the remaining deadline and never starts after its expiry',async()=>{
  let calls=0;
  const fetcher:typeof fetch=async(_url,init)=>{
    calls++;
    return new Promise((_,reject)=>{
      const stop=()=>reject(new DOMException('synthetic timeout','AbortError'));
      if(init?.signal?.aborted)stop();
      else init?.signal?.addEventListener('abort',stop,{once:true});
    });
  };
  const model=new GeminiProvider('fixture','fixture',fetcher,{timeoutMs:12000,deadline:Date.now()+40});
  await assert.rejects(model.generateResponse(publicRequest),e=>e instanceof TemporaryModelError&&e.reason==='timeout');
  assert.equal(calls,1);
  await assert.rejects(model.generateResponse(publicRequest),/remaining execution time/);
  assert.equal(calls,1);
});
test('Retry-After prevents immediate recovery and records quota separately from availability',async()=>{
  for(const status of [429,503]){
    const model=new GeminiProvider('fixture','fixture',async()=>new Response('',{status,headers:{'Retry-After':new Date(Date.now()+600000).toUTCString()}}));
    await assert.rejects(model.generateResponse(publicRequest),e=>e instanceof TemporaryModelError&&!e.retrySame&&e.cooldownSeconds>=590&&e.reason===(status===429?'rate_limit':'unavailable'));
  }
  assert.equal(retryDelay(0,0),100);
  assert.equal(retryDelay(0,1),200);
  assert.equal(retryDelay(1,1),400);
  assert.equal(retryDelay(20,1),1600);
});
test('provider recovery lease covers the current execution window and blocks a concurrent probe',async()=>{
  const store=openTestDb();
  try{
    const repo=new Repository(store.db),claim=await repo.claim('71',1,12,90);
    assert.equal(claim.kind,'work');if(claim.kind!=='work')return;
    store.raw.exec("INSERT INTO model_health(provider,cooldown_until) VALUES('gemini',unixepoch()-1)");
    const env={DB:store.db,TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_OWNER_IDS:'71',TELEGRAM_WEBHOOK_SECRET:'fixture',GEMINI_API_KEY:'fixture'};
    const budget=new ExecutionBudget(store.db,claim.lease,limits(env));
    let providerCalls=0;
    const registry=new ModelRegistry(env,budget,async()=>{
      providerCalls++;
      const row=store.raw.prepare("SELECT probe_until-unixepoch() AS seconds FROM model_health WHERE provider='gemini'").get()!;
      assert.ok(Number(row.seconds)>=23);
      const rival=new ModelRegistry(env,budget,async()=>{throw Error('Unexpected second request')});
      await assert.rejects(rival.generateResponse(publicRequest),/No authorized inference provider/);
      return Response.json({candidates:[{content:{parts:[{text:'Fixture answer'}]},finishReason:'STOP'}]});
    });
    assert.equal(await registry.generateResponse(publicRequest),'Fixture answer');assert.equal(providerCalls,1);
  }finally{store.close();}
});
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
