import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { session } from './support/session.ts';
import { GeminiProvider } from '../src/providers/gemini.ts';
import { openTestDb } from './support/sqlite.ts';

test('populated legacy profile preserves its ID and grant across reopen, respects intent and revocation',async()=>{
  const path=join(mkdtempSync(join(tmpdir(),'profile-test-')),'state.sqlite');
  const old=openTestDb(path,'0005_reliability.sql');
  old.raw.exec("INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,share_provider) VALUES('fixture',16,'note','OWNER PROFILE: synthetic ceramic workshop',1,1,'owner','gemini')");old.close();
  const requests:string[]=[];
  const h=session(path,{generateResponse:async r=>{requests.push(JSON.stringify(r.messages));return 'Fixture advice';}});
  try{
    assert.match(await h.send('/profile'),/#16.*Gemini grant.*review age/);
    await h.send('What do you know about my business?');assert.match(requests.at(-1)!,/synthetic ceramic/);
    await h.send('Hello there');assert.doesNotMatch(requests.at(-1)!,/synthetic ceramic/);
    await h.send('/unshare 16');assert.match(await h.send('What do you know about my business?'),/without an eligible/);
    await h.send('/restrict 16');assert.match(await h.send('What do you know about my business?'),/restricted/);
    assert.doesNotMatch(await h.send('/profile'),/ceramic/);
    assert.match(await h.send('/profile','other'),/Use \/profile/);
    assert.equal(requests.length,2);
  }finally{h.close();}
});

test('preview is owner bound, conflicts and duplicates are counted and confirmation is atomic',async()=>{
  const requests:string[]=[];const h=session(':memory:',{generateResponse:async r=>{requests.push(JSON.stringify(r.messages));return 'Advice';}});
  try{
    const record={category:'note',text:'Course: synthetic geometry',field:'academic'};
    const payload=JSON.stringify([record,record]);
    const preview=await h.send('/import '+payload);assert.match(preview,/1 new, 1 duplicate/);
    const confirm=preview.match(/\/import confirm [a-f0-9-]+/)![0];
    assert.match(await h.send(confirm,'other'),/No active/);
    assert.equal(h.raw.prepare('SELECT count(*) n FROM memories').get()!.n,0);
    assert.match(await h.send(confirm),/Imported 1/);
    assert.match(await h.send(confirm),/No active/);
    const id=h.raw.prepare('SELECT id FROM memories').get()!.id;
    assert.match(await h.send('/profile'),/local only/);
    await h.send('/share '+id+' gemini');
    await h.send('What is my academic background?');assert.match(requests.at(-1)!,/synthetic geometry/);
    assert.match(await h.send('/import '+JSON.stringify([{...record,text:'Course: different'}])),/1 conflict/);
    h.raw.prepare('UPDATE memories SET archive_after=1').run();
    assert.match(await h.send('What is my academic background?'),/No active saved/);
    await h.send('/forget '+id);
    assert.equal(h.raw.prepare('SELECT count(*) n FROM memories').get()!.n,0);
    assert.match(await h.send('/import [{"category":"bad","text":"x"}]'),/0 saved/);
    await h.send('/import '+payload);await h.send('/import cancel');
    assert.match(await h.send(confirm),/No active/);
  }finally{h.close();}
});

test('Gemini can omit an optional standalone link and still rejects a factual source substitution',async()=>{
  let answer='Use a small test.\nFurther reading: https://example.org/';
  const model=new GeminiProvider('fixture','fixture',async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:answer}]}}]}));
  const outcomes:string[]=[];
  const input={system:'advice',messages:[{role:'user' as const,text:'A project question'}],onValidation:(v:string)=>outcomes.push(v)};
  assert.match(await model.generateResponse(input),/Use a small test.*omitted/s);
  answer='Verified source: https://example.org/';await assert.rejects(model.generateResponse(input),/unverified link/);
  answer='Your saved project references Node.js.';assert.equal(await model.generateResponse(input),answer);
  assert.deepEqual(outcomes,['removed optional link','withheld link']);
});
