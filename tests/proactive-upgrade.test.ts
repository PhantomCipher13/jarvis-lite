import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openTestDb} from './support/sqlite.ts';
import {tick} from '../src/scheduling/engine.ts';

test('populated executive schema retains its existing reminder and creates no notification consent',async()=>{
  const folder=mkdtempSync(join(tmpdir(),'proactive-upgrade-'));
  const file=join(folder,'staging.sqlite');
  try{
    const old=openTestDb(file,'0008_executive.sql');
    old.raw.exec("INSERT INTO executive_tasks(owner,id,title,priority,status,minutes,created,updated) VALUES('1',3,'Synthetic obligation','normal','open',30,1,1)");
    old.raw.exec("INSERT INTO task_reminders VALUES('1',3,1800000000,'Asia/Kolkata','pending','synthetic-key')");
    const reminder=old.raw.prepare('SELECT * FROM task_reminders').get();old.close();
    const upgraded=openTestDb(file);
    try{
      assert.deepEqual(upgraded.raw.prepare('SELECT * FROM task_reminders').get(),reminder);
      assert.equal(upgraded.raw.prepare('SELECT count(*) n FROM notification_settings').get()!.n,0);
      let sends=0;
      await tick({DB:upgraded.db,TELEGRAM_OWNER_IDS:'1',TELEGRAM_BOT_TOKEN:'fixture',TELEGRAM_WEBHOOK_SECRET:'fixture'},async()=>{sends++;return Response.json({ok:true});},()=>1800000000);
      assert.equal(sends,0);assert.equal(upgraded.raw.prepare('SELECT count(*) n FROM schedules').get()!.n,0);
      assert.deepEqual(upgraded.raw.prepare('PRAGMA foreign_key_check').all(),[]);
    }finally{upgraded.close();}
  }finally{rmSync(folder,{recursive:true,force:true});}
});
