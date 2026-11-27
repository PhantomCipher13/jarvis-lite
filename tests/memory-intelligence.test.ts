import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Repository } from '../src/memory/repository.ts';
import type { Category } from '../src/memory/repository.ts';
import { memoryCommand } from '../src/telegram/memory-commands.ts';
import { openTestDb } from './support/sqlite.ts';

function fixture(t: TestContext) {
  const handle = openTestDb();
  t.after(handle.close);
  let now = 2_000_000;
  let update = 0;
  const repo = new Repository(handle.db, () => now);
  async function start(owner = 'A') {
    const result = await repo.claim(owner, ++update, 200, 200);
    assert.equal(result.kind, 'work');
    assert.equal(result.limited, false);
    return result.lease;
  }
  async function send(command: string, args: string, owner = 'A') {
    const lease = await start(owner);
    const result = await memoryCommand(command, args, lease, repo);
    assert.ok(result);
    await repo.stage(lease, result.text, result.changes);
    await repo.complete(lease);
    return { id: lease.memoryId, text: result.text };
  }
  async function save(category: Category, text: string, owner = 'A') {
    const lease = await start(owner);
    await repo.stage(lease, 'Saved.', { memory: { op: 'save', category, text } });
    await repo.complete(lease);
    return lease.memoryId;
  }
  return { repo, raw: handle.raw, start, send, save, tick: (seconds:number) => { now += seconds; } };
}

test('upgrading a populated v0.1 file preserves IDs, opt-in history, and unsent delivery cursor without auto-sharing', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'jarvis-upgrade-'));
  const path = join(dir, 'local.sqlite');
  const legacy = openTestDb(path, '0001_initial.sql');
  const now = 2_000_000;
  legacy.raw.prepare('INSERT INTO memories VALUES (?,?,?,?,?)').run('A', 41, 'project', 'build the campus site', now);
  legacy.raw.prepare('INSERT INTO owner_settings VALUES (?,?)').run('A', 1);
  legacy.raw.prepare('INSERT INTO turns VALUES (?,?,?,?,?)').run('A', 40, 'old question', 'old answer', now);
  legacy.raw.prepare("INSERT INTO deliveries (id,owner,update_id,created_at,admitted,state,reply,cursor) VALUES (?,?,?,?,1,'send',?,1)")
    .run(41,'A',123,now,'previous staged reply');
  legacy.close();
  const upgraded = openTestDb(path);
  t.after(() => { upgraded.close(); rmSync(dir,{recursive:true,force:true}); });
  const repo = new Repository(upgraded.db, () => now);
  assert.deepEqual(await repo.memory('A',41), { id:41, category:'project', text:'build the campus site' });
  const metadata = await repo.detail('A',41);
  assert.equal(metadata?.source,'legacy');
  assert.equal(metadata?.created_at,now);
  assert.equal(metadata?.share_provider,null);
  assert.deepEqual(await repo.relevant('A','campus site','gemini'),[]);
  assert.equal((await repo.canAsk('A',41,'gemini'))?.id,41);
  assert.equal((await repo.status('A')).historyEnabled,true);
  assert.equal((await repo.history('A'))[0]?.text,'old question');
  const replay = await repo.claim('A',123);
  assert.equal(replay.kind,'send');
  assert.equal(replay.reply,'previous staged reply');
  assert.equal(replay.cursor,1);
  await repo.complete(replay.lease);
  const next = await repo.claim('A',124);
  assert.equal(next.kind,'work');
  assert.ok(next.lease.memoryId > 41);
});

test('automatic attachment is owner- and provider-scoped, active, confirmed, relevant and bounded', async t => {
  const h = fixture(t);
  const goal = await h.save('goal','Grow weekend website income');
  const constraint = await h.save('constraint','Time budget: six hours');
  const unrelated = await h.save('note','Music reading');
  await h.send('/share',goal+' gemini');
  await h.send('/share',constraint+' gemini');
  await h.send('/share',unrelated+' gemini');
  const foreign = await h.save('goal','Weekend website elsewhere','B');
  await h.send('/share',foreign+' gemini','B');
  assert.deepEqual((await h.repo.relevant('A','weekend website','gemini')).map(row=>row.id),[goal]);
  assert.deepEqual(await h.repo.relevant('A','weekend website','other'),[]);
  assert.equal(await h.repo.canAsk('A',goal,'other'),null);
  assert.deepEqual((await h.repo.relevant('A','how should I decide','gemini',true)).map(row=>row.id).sort(),[goal,constraint].sort());
  assert.equal(await h.repo.canAsk('B',goal,'gemini'),null);
  await h.send('/unshare',String(goal));
  assert.deepEqual(await h.repo.relevant('A','weekend website','gemini'),[]);
  assert.ok(await h.repo.canAsk('A',goal,'gemini'));
  await h.send('/restrict',String(goal));
  assert.match((await h.send('/share',goal+' gemini')).text,/blocked/i);
  assert.equal(await h.repo.canAsk('A',goal,'gemini'),null);
  await h.send('/unrestrict',String(goal));
  assert.deepEqual(await h.repo.relevant('A','weekend website','gemini'),[]);
  const inferred = (await h.send('/infer','preference Study Rust this weekend')).id;
  assert.match((await h.repo.canAsk('A',inferred,'gemini'))!.text,/unconfirmed/i);
  assert.match((await h.send('/share',inferred+' gemini')).text,/blocked/i);
  await h.send('/confirm',String(inferred));
  await h.send('/share',inferred+' gemini');
  assert.equal((await h.repo.relevant('A','Rust','gemini'))[0]?.id,inferred);
  const localIdea = await h.send('/idea','Build a new observability service');
  assert.match((await h.send('/ideas','')).text,/observability/);
  assert.ok(!(await h.repo.relevant('A','observability','gemini',true)).some(row=>row.id===localIdea.id));
});

test('journal and feedback keep structured outcomes and separate grants; sensitive last field blocks the whole payload', async t => {
  const h = fixture(t);
  const journal = (await h.send('/journal','Choose a portfolio project')).id;
  const fields = {
    alternatives:'Client site, class project', assumptions:'Class deadline is Friday', recommendation:'Ship the client site',
    choice:'Do the class project', expected:'Meet the Friday deadline', actual:'Submitted on Thursday', lessons:'Leave a day for review',
  };
  for(const [field,value] of Object.entries(fields)) await h.send('/journalset',journal+' '+field+' '+value);
  const view = await h.repo.memory('A',journal);
  for(const [field,value] of Object.entries(fields)) assert.ok(view!.text.includes(field+': '+value));
  const feedback = (await h.send('/feedback',journal+' rejected Reserve time for exams')).id;
  assert.match((await h.repo.memory('A',feedback))!.text,/response: rejected/);
  assert.equal((await h.repo.detail('A',feedback))?.share_provider,null);
  await h.send('/share',journal+' gemini');
  assert.deepEqual((await h.repo.relevant('A','portfolio','gemini')).map(r=>r.id),[journal]);
  await h.send('/share',feedback+' gemini');
  assert.deepEqual((await h.repo.relevant('A','portfolio','gemini')).map(r=>r.id).sort(),[journal,feedback].sort());
  assert.equal((await h.repo.memories('A',{ query:'Submitted on Thursday' }))[0]?.id,journal);
  await h.send('/unshare',String(feedback));
  assert.deepEqual((await h.repo.relevant('A','portfolio','gemini')).map(r=>r.id),[journal]);
  await h.send('/journalset',journal+' actual Confidential client document');
  assert.equal((await h.repo.detail('A',journal))?.share_provider,null);
  assert.equal(await h.repo.canAsk('A',journal,'gemini'),null);
  assert.match((await h.send('/share',journal+' gemini')).text,/blocked/i);
  // Even malformed/imported grants cannot override the final full-content filter.
  h.raw.prepare("UPDATE memories SET share_provider = 'gemini' WHERE owner = ? AND id = ?").run('A',journal);
  assert.ok(!(await h.repo.relevant('A','portfolio','gemini')).some(r=>r.id===journal));
  assert.match((await h.send('/details',String(journal),'B')).text,/no saved record/i);
});

test('maintenance identifies duplicates, contradictions, stale and low-relevance items, and completed tasks without deleting them', async t => {
  const h = fixture(t);
  const original = await h.save('preference','IDE: VS Code');
  const dup = await h.save('preference','IDE: VS Code');
  const conflict = await h.save('preference','IDE: Vim');
  const task = await h.save('task','Completed client landing page');
  await h.send('/importance',conflict+' low');
  h.tick(91*86400);
  const report = (await h.send('/maintenance','')).text;
  for(const word of ['duplicate','different value','90 days','relevance','completed']) assert.ok(report.includes(word));
  assert.equal((await h.repo.memories('A')).length,4);
  assert.match((await h.send('/merge',original+' '+conflict)).text,/requires/);
  await h.send('/merge',original+' '+dup);
  await h.send('/done',String(task));
  assert.deepEqual((await h.repo.memories('A',{archived:true})).map(r=>r.id).sort(),[dup,task].sort());
  assert.match((await h.repo.detail('A',dup))!.archived!,/consolidated/);
  await h.send('/restore',String(dup));
  assert.equal((await h.repo.detail('A',dup))?.archived,null);
  await h.send('/share',original+' gemini');
  await h.send('/retain',original+' 2');
  h.tick(2*86400);
  assert.equal(await h.repo.canAsk('A',original,'gemini'),null);
  assert.deepEqual(await h.repo.relevant('A','IDE','gemini'),[]);
  await h.repo.cleanup();
  assert.equal((await h.repo.detail('A',original))?.archived,'owner retention period');
  assert.equal((await h.repo.detail('A',original))?.share_provider,null);
  assert.equal((await h.repo.memory('A',original))?.text,'IDE: VS Code');
});

test('a failed staged permission change rolls back; stale replies cannot grant access or change a journal', async t => {
  const h = fixture(t);
  const id = (await h.send('/journal','Draft a project plan')).id;
  const lease = await h.start();
  const sharing = await memoryCommand('/share',id+' gemini',lease,h.repo);
  assert.ok(sharing?.changes?.memory);
  h.raw.exec("CREATE TRIGGER fail_ack BEFORE UPDATE OF reply ON deliveries WHEN NEW.reply='fail' BEGIN SELECT RAISE(ABORT,'test failure'); END");
  await assert.rejects(h.repo.stage(lease,'fail',sharing.changes));
  assert.deepEqual(await h.repo.relevant('A','project','gemini'),[]);
  h.tick(121);
  const current = await h.start();
  await assert.rejects(h.repo.stage(lease,'stale',sharing.changes));
  await assert.rejects(h.repo.stage(lease,'stale',{memory:{op:'journalset',id,field:'choice',value:'stale'}}));
  await h.repo.stage(current,'ok');
  await h.repo.complete(current);
  assert.equal((await h.repo.detail('A',id))?.share_provider,null);
  assert.doesNotMatch((await h.repo.memory('A',id))!.text,/stale/);
});

