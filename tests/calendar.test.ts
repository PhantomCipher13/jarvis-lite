import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test,{type TestContext} from 'node:test';
import { openTestDb } from './support/sqlite.ts';
import { Repository } from '../src/memory/repository.ts';
import { callback,calendarCommand,SCOPE } from '../src/calendar/oauth.ts';
import { calendarSource,intervals } from '../src/calendar/availability.ts';
import { seal } from '../src/calendar/secrets.ts';
import { plannerCommand } from '../src/executive/planner.ts';
import type { Env } from '../src/config/env.ts';
test('0013 populated upgrade preserves restricted records, settings and dispatch limits with both integrations off',()=>{
  const dir=mkdtempSync(join(tmpdir(),'jarvis-voice-upgrade-')),file=join(dir,'staging.sqlite');
  try{
    const old=openTestDb(file,'0013_focus_controls.sql');
    old.raw.exec("INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,restricted) VALUES('71',16,'note','Synthetic only',1,2,'owner',1); INSERT INTO notification_settings(owner,enabled,daily_limit) VALUES('71',0,3)");
    const memory=old.raw.prepare('SELECT * FROM memories').get(),settings=old.raw.prepare('SELECT * FROM notification_settings').get();old.close();
    const current=openTestDb(file);
    try{
      assert.deepEqual(current.raw.prepare('SELECT * FROM memories').get(),memory);assert.deepEqual(current.raw.prepare('SELECT * FROM notification_settings').get(),settings);
      for(const table of ['voice_preferences','calendar_grants','calendar_sessions','calendar_usage','voice_attempts'])assert.equal(current.raw.prepare('SELECT count(*) n FROM '+table).get()!.n,0);
      assert.deepEqual(current.raw.prepare('PRAGMA foreign_key_check').all(),[]);
    }finally{current.close();}
  }finally{rmSync(dir,{recursive:true,force:true});}
});
function setup(t:TestContext){
  const s=openTestDb();t.after(s.close);
  const env:Env={DB:s.db,CALENDAR_ENABLED:'1',CALENDAR_ENCRYPTION_KEY:btoa('x'.repeat(32)),GOOGLE_CLIENT_ID:'fixture',
    GOOGLE_CLIENT_SECRET:'fixture',CALENDAR_REDIRECT_URI:'https://fixture.invalid/calendar/callback',
    TELEGRAM_OWNER_IDS:'71,72',TELEGRAM_WEBHOOK_SECRET:'fixture',TELEGRAM_BOT_TOKEN:'fixture'};
  const repo=new Repository(s.db);let seq=0;
  const calls:string[]=[],state={expired:false,revokeFail:false};
  const http:typeof fetch=async(url,init)=>{
    calls.push(new URL(String(url)).pathname);
    if(String(url).endsWith('/revoke'))return new Response(null,{status:state.revokeFail?503:200});
    if(String(url).endsWith('/token')){
      const p=new URLSearchParams(String(init?.body));
      if(state.expired)return Response.json({error:'invalid_grant'},{status:400});
      if(p.get('grant_type')==='authorization_code')assert.equal(p.get('code_verifier')!.length,43);
      return Response.json({scope:SCOPE,access_token:'access-fixture',refresh_token:'refresh-fixture'});
    }
    const b=JSON.parse(String(init?.body));assert.deepEqual(b.items,[{id:'primary'}]);
    assert.deepEqual(Object.keys(b).sort(),['items','timeMax','timeMin']);
    return Response.json({calendars:{primary:{busy:[{start:'2031-04-01T12:30:00Z',end:'2031-04-01T13:30:00Z',summary:'FORBIDDEN FIXTURE'}]}}});
  };
  async function cmd(args:string,owner='71'){
    const c=await repo.claim(owner,++seq,90,90);assert.equal(c.kind,'work');
    const r=await calendarCommand(env,c.lease,args,http);await repo.stage(c.lease,r.text,r.changes);await repo.complete(c.lease);return r.text;
  }
  async function link(){const msg=await cmd('connect');const url=new URL(msg.split('\n').at(-1)!);assert.equal(url.searchParams.get('scope'),SCOPE);
    return env.CALENDAR_REDIRECT_URI+'?code=test-code&state='+url.searchParams.get('state');}
  return {...s,env,http,state,calls,cmd,link};
}
test('calendar PKCE callback and Telegram confirmation bind one owner, expiry and single use; tokens are encrypted',async t=>{
  const h=setup(t);let url=await h.link();h.raw.exec('UPDATE calendar_sessions SET expires=1');
  assert.equal((await callback(new Request(url),h.env)).status,400);url=await h.link();
  assert.equal((await callback(new Request(url+'x'),h.env)).status,400);
  const response=await callback(new Request(url),h.env);assert.equal(response.status,200);
  const proof=(await response.text()).split(' ').pop()!;assert.equal((await callback(new Request(url),h.env)).status,400);
  const session=JSON.stringify(h.raw.prepare('SELECT * FROM calendar_sessions').get());assert.ok(!session.includes('test-code')&&!session.includes(proof));
  assert.match(await h.cmd('confirm '+proof,'72'),/invalid/);assert.deepEqual(h.calls,[]);
  assert.match(await h.cmd('confirm '+proof),/Calendar connected/);assert.match(await h.cmd('confirm '+proof),/already used/);
  const saved=h.raw.prepare('SELECT envelope FROM calendar_grants').get()!;assert.ok(!String(saved.envelope).includes('refresh-fixture'));
  h.state.revokeFail=true;assert.match(await h.cmd('disconnect'),/unconfirmed/);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM calendar_grants').get()!.n,0);
});
test('primary free/busy respects zone, clips all-day intervals, blocks overload, suppresses details and falls back after revocation',async t=>{
  const h=setup(t);const box=await seal(h.env.CALENDAR_ENCRYPTION_KEY!,'71:refresh','refresh-fixture');
  h.raw.prepare('INSERT INTO calendar_grants(owner,envelope) VALUES(?,?)').run('71',box);
  h.raw.exec("INSERT INTO executive_tasks(owner,id,title,priority,status,minutes,created,updated) VALUES('71',1,'Synthetic academic assignment','high','open',80,1,1)");
  const lease={owner:'71',updateId:44,token:'test',memoryId:5};
  const get=(id:number,max=3)=>calendarSource(h.env,h.http,max,Date.now()+10000,id);
  const plan=await plannerCommand('/today','2031-04-01 18:00-20:00',{db:h.db,lease,calendar:get(44)});
  assert.match(plan.text,/18:00–19:00 Calendar busy/);assert.match(plan.text,/45 min/);assert.match(plan.text,/Deferred #1/);
  assert.doesNotMatch(plan.text,/FORBIDDEN/);
  assert.equal((await get(45)('72','2031-04-01','Asia/Kolkata')).blocks.length,0);
  assert.match((await get(46,1)('71','2031-04-01','Asia/Kolkata')).notice,/unverified/);
  const from=Date.parse('2031-04-01T00:00:00Z');
  assert.deepEqual(intervals([{start:'2031-03-25T00:00:00Z',end:'2031-04-03T00:00:00Z'}],from,from+86400000),[{start:0,finish:1440,title:'Calendar busy'}]);
  assert.deepEqual(intervals([],from,from+86400000),[]);
  h.state.expired=true;const fallback=await plannerCommand('/replan','2031-04-01 18:00-20:00',{db:h.db,lease,calendar:get(47)});
  assert.match(fallback.text,/expired or revoked/);assert.match(fallback.text,/Suggested/);
  assert.equal(h.raw.prepare('SELECT count(*) n FROM calendar_grants').get()!.n,0);
  const calls=h.calls.length;await get(48)('71','2031-04-01','Asia/Kolkata');assert.equal(h.calls.length,calls);
});
