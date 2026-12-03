import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openTestDb } from './support/sqlite.ts';

test('populated 0004 and 0005 survive interrupted migration and ledger-based resume through 0008',()=>{
  const folder=mkdtempSync(join(tmpdir(),'jarvis-upgrade-'));
  const file=join(folder,'staging.db');
  const selected=(raw:DatabaseSync)=>[
    'SELECT owner,id,text,category,confirmed,restricted,share_provider,source,details FROM memories ORDER BY owner,id',
    'SELECT owner,history_enabled FROM owner_settings ORDER BY owner',
    'SELECT * FROM turns ORDER BY owner,id',
    'SELECT owner,update_id,state,cursor,reply FROM deliveries ORDER BY id',
  ].map(query=>raw.prepare(query).all());
  try {
    const old=openTestDb(file,'0004_research_cache.sql');
    old.raw.exec(`INSERT INTO owner_settings VALUES ('alpha',1),('beta',0);
      INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,restricted,share_provider,details) VALUES
      ('alpha',16,'note','OWNER PROFILE: synthetic potter',1,2,'owner',0,'gemini','{}'),
      ('beta',16,'note','Restricted test fixture',1,2,'owner',1,NULL,'{}'),
      ('alpha',23,'decision','Test a short batch',1,2,'journal',0,NULL,'{"choice":"six units","actual":"four units"}');
      INSERT INTO turns VALUES ('alpha',3,'Synthetic question','Synthetic answer',4);
      INSERT INTO deliveries(owner,update_id,created_at,admitted,state,cursor,reply)
      VALUES ('alpha',10,1,1,'send',1,'Synthetic multi-part delivery');`);
    const expected=selected(old.raw);
    old.close();
    const mid=openTestDb(file,'0005_reliability.sql');
    assert.deepEqual(selected(mid.raw),expected);
    assert.equal(mid.raw.prepare('SELECT format_version FROM deliveries').get()!.format_version,0);
    mid.raw.exec(`UPDATE owner_settings SET retention_days=3 WHERE owner='alpha';
      INSERT INTO pending_plans VALUES('alpha','{"ids":[2],"original":"Synthetic project"}',4000000000);
      CREATE INDEX memory_profile ON memories(owner);`);
    const continuation=mid.raw.prepare('SELECT * FROM pending_plans').all();
    mid.close();
    assert.throws(()=>openTestDb(file),/index memory_profile already exists/);
    const stopped=new DatabaseSync(file);
    assert.equal(stopped.prepare('SELECT count(*) n FROM test_migrations').get()!.n,5);
    assert.equal(stopped.prepare("SELECT count(*) n FROM pragma_table_info('memories') WHERE name='profile_field'").get()!.n,0);
    assert.deepEqual(selected(stopped),expected);
    stopped.exec('DROP INDEX memory_profile'); // Remove only the collision injected into the fixture.
    stopped.close();
    const current=openTestDb(file,'0008_executive.sql');
    try {
      assert.equal(current.raw.prepare('SELECT count(*) n FROM test_migrations').get()!.n,8);
      assert.deepEqual(selected(current.raw),expected);
      assert.deepEqual(current.raw.prepare('SELECT * FROM pending_plans').all(),continuation);
      assert.equal(current.raw.prepare("SELECT retention_days FROM owner_settings WHERE owner='alpha'").get()!.retention_days,3);
      assert.deepEqual(current.raw.prepare("SELECT profile_field,format_version,cursor FROM memories JOIN deliveries USING(owner) WHERE memories.id=16").get(),Object.assign(Object.create(null),{profile_field:'profile',format_version:0,cursor:1}));
      assert.deepEqual(current.raw.prepare('PRAGMA foreign_key_check').all(),[]);
    } finally {current.close();}
  } finally {rmSync(folder,{recursive:true,force:true});}
});
