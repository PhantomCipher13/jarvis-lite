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

test('0011 upgrade retains parked delivery data, prior notification choices and legacy job progress',()=>{
  const folder=mkdtempSync(join(tmpdir(),'guardian-upgrade-')),file=join(folder,'upgrade.sqlite');
  try{
    const old=openTestDb(file,'0011_workflow_progress.sql');
    old.raw.exec(`INSERT INTO notification_settings(owner,enabled,quiet_start,quiet_end) VALUES('1',0,1200,480);
      INSERT INTO schedules(id,owner,workflow,input,timezone,recurrence,anchor,next_at,check_at,created,updated)
      VALUES(7,'1','research','Public topic','Asia/Kolkata','once',3,3,3,1,1);
      INSERT INTO schedule_runs(schedule,owner,due,state,started,prepared_text) VALUES(7,'1',3,'prepared',2,'Synthetic saved result');
      INSERT INTO executive_jobs(owner,id,objective,steps,state,cursor,results,expires)
      VALUES('1',4,'Example','[]','completed',1,'[{"tool":"plan.suggest","status":"completed","summary":"Synthetic"}]',100);
      INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,restricted) VALUES('1',16,'goal','Private synthetic goal',1,2,'owner',1);`);
    const job=old.raw.prepare('SELECT cursor,results FROM executive_jobs').get();old.close();
    const current=openTestDb(file);try{
      assert.deepEqual(current.raw.prepare('SELECT cursor,results FROM executive_jobs').get(),job);
      assert.equal(current.raw.prepare('SELECT prepared_text FROM schedule_runs').get()!.prepared_text,'Synthetic saved result');
      assert.deepEqual({...current.raw.prepare('SELECT enabled,quiet_start,daily_limit FROM notification_settings').get()},{enabled:0,quiet_start:1200,daily_limit:8});
      assert.deepEqual({...current.raw.prepare('SELECT id,restricted,share_provider FROM memories').get()},{id:16,restricted:1,share_provider:null});
      assert.equal(current.raw.prepare('SELECT count(*) n FROM focus_settings').get()!.n,0);
      assert.deepEqual(current.raw.prepare('PRAGMA foreign_key_check').all(),[]);
    }finally{current.close();}
  }finally{rmSync(folder,{recursive:true,force:true});}
});
