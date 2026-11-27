import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Repository } from '../src/memory/repository.ts';
import type { Claim, Changes } from '../src/memory/repository.ts';
import { openTestDb } from './support/sqlite.ts';

function requireWork(claim: Claim) {
  assert.equal(claim.kind, 'work');
  return claim;
}

async function delivered(repo: Repository, owner: string, update: number, changes: Changes = {}) {
  const { lease, limited } = requireWork(await repo.claim(owner, update, 100, 100));
  assert.equal(limited, false);
  await repo.stage(lease, 'reply', changes);
  await repo.complete(lease);
  return lease.memoryId;
}

test('migration and owner-scoped memory survive a database close and reopen', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'jarvis-db-'));
  const path = join(dir, 'test.sqlite');
  let handle = openTestDb(path);
  t.after(() => { handle.close(); rmSync(dir, { recursive: true, force: true }); });
  let repo = new Repository(handle.db);
  const id = await delivered(repo, 'A', 70, { memory: { op: 'save', category: 'project', text: 'Site work' } });
  handle.close();
  handle = openTestDb(path);
  repo = new Repository(handle.db);
  assert.deepEqual(await repo.memory('A', id), { id, category: 'project', text: 'Site work' });
  assert.equal(await repo.memory('B', id), null);
  await delivered(repo, 'B', 70, { memory: { op: 'delete', id } });
  await delivered(repo, 'A', 71, { memory: { op: 'edit', id, text: 'Client site' } });
  assert.equal((await repo.memories('A', { category: 'project', query: 'CLIENT' }))[0]?.text, 'Client site');
  await delivered(repo, 'A', 72, { memory: { op: 'delete', id } });
  assert.equal(await repo.memory('A', id), null);
});

test('literal memory search with pagination and stable ordering', async t => {
  const handle = openTestDb();
  t.after(handle.close);
  const repo = new Repository(handle.db, () => 2_000_000);
  const ids = [];
  for (let i = 0; i < 12; i++) {
    ids.push(await delivered(repo, 'A', i, { memory: { op: 'save', category: 'note', text: `100%_complete ${i}` } }));
  }
  assert.deepEqual((await repo.memories('A', { query: '%_', page: 2 })).map(row => row.id), ids.slice(0, 2).reverse());
  assert.deepEqual(await repo.memories('A', { query: "%' OR 1=1 --" }), []);
  assert.deepEqual(await repo.memories('B'), []);
  await assert.rejects(repo.memories('A', { page: -1 }));
});

test('history defaults off, is bounded, expires and can be purged per owner', async t => {
  const handle = openTestDb();
  t.after(handle.close);
  let now = 2_000_000;
  const repo = new Repository(handle.db, () => now);
  const turn = { user: 'where?', assistant: 'here' };
  await delivered(repo, 'A', 1, { history: turn });
  assert.equal((await repo.status('A')).historyEnabled, false);
  assert.deepEqual(await repo.history('A'), []);
  await delivered(repo, 'A', 2, { historyEnabled: true });
  await delivered(repo, 'B', 8, { historyEnabled: true, history: turn });
  for (let i = 3; i <= 9; i++) {
    await delivered(repo, 'A', i, { history: { user: String(i), assistant: 'x'.repeat(2500) } });
  }
  assert.equal((await repo.status('A')).turns, 6);
  const messages = await repo.history('A');
  assert.equal(messages.length, 12);
  assert.deepEqual(messages[0], { role: 'user', text: '4' });
  assert.equal(messages[11]!.text.length, 2000);
  await delivered(repo, 'A', 10, { historyEnabled: false });
  assert.deepEqual(await repo.history('A'), []);
  assert.equal((await repo.history('B')).length, 2);
  now += 7 * 86_400;
  assert.deepEqual(await repo.history('B'), []);
  await repo.cleanup();
  assert.equal(handle.raw.prepare('SELECT count(*) AS n FROM turns').get()!.n, 0);
});

test('duplicate and concurrent claims serialize each owner; released staged replies resume from cursor', async t => {
  const handle = openTestDb();
  t.after(handle.close);
  const repo = new Repository(handle.db);
  const [first, duplicate] = await Promise.all([repo.claim('A', 100), repo.claim('A', 100)]);
  const { lease } = requireWork(first);
  assert.equal(duplicate.kind, 'busy');
  assert.equal((await repo.claim('A', 101)).kind, 'busy');
  assert.equal((await repo.claim('B', 100)).kind, 'work');
  await repo.stage(lease, 'reply with multiple parts', { memory: { op: 'save', category: 'goal', text: 'learn' } });
  await repo.checkpoint(lease, 1);
  await repo.release(lease);
  const replay = await repo.claim('A', 100);
  assert.equal(replay.kind, 'send');
  assert.equal(replay.reply, 'reply with multiple parts');
  assert.equal(replay.cursor, 1);
  await assert.rejects(repo.complete(lease));
  await repo.complete(replay.lease);
  assert.equal((await repo.claim('A', 100)).kind, 'done');
  assert.equal((await repo.claim('A', 101)).kind, 'work');
  assert.equal((await repo.memories('A')).length, 1);
  assert.equal(handle.raw.prepare('SELECT reply FROM deliveries WHERE owner = ? AND update_id = ?').get('A', 100)!.reply, null);
});

test('expired lease cannot write side effects; invalid changes roll back', async t => {
  const handle = openTestDb();
  t.after(handle.close);
  let now = 2_000_000;
  const repo = new Repository(handle.db, () => now);
  const original = requireWork(await repo.claim('A', 0));
  now += 121;
  const retry = requireWork(await repo.claim('A', 0));
  await assert.rejects(repo.stage(original.lease, 'stale', { historyEnabled: true, memory: { op: 'save', category: 'goal', text: 'stale' } }));
  await repo.release(original.lease);
  assert.deepEqual(await repo.memories('A'), []);
  assert.equal((await repo.status('A')).historyEnabled, false);
  await assert.rejects(repo.stage(retry.lease, 'failed', { memory: { op: 'save', category: 'note', text: '' } }));
  await repo.stage(retry.lease, 'ok', { memory: { op: 'save', category: 'note', text: 'accepted' } });
  await assert.rejects(repo.stage(retry.lease, 'second reply', { memory: { op: 'edit', id: retry.lease.memoryId, text: 'double apply' } }));
  await repo.complete(retry.lease);
  assert.equal((await repo.memory('A', retry.lease.memoryId))!.text, 'accepted');
});

test('a newer update fences delayed writes from an earlier Worker with an older clock', async t => {
  const handle = openTestDb();
  t.after(handle.close);
  const earlier = new Repository(handle.db, () => 2_000_000);
  const later = new Repository(handle.db, () => 2_000_130);
  const stale = requireWork(await earlier.claim('A', 1));
  const live = requireWork(await later.claim('A', 2));
  await assert.rejects(earlier.stage(stale.lease, 'stale response', { historyEnabled: true }));
  assert.equal((await later.status('A')).historyEnabled, false);
  await later.stage(live.lease, 'ok');
  await later.complete(live.lease);
});

test('a failure staging a reply rolls back all associated changes and can be retried', async t => {
  const handle = openTestDb();
  t.after(handle.close);
  const repo = new Repository(handle.db);
  const { lease } = requireWork(await repo.claim('A', 9));
  const changes: Changes = {
    memory: { op: 'save', category: 'project', text: 'my project' },
    historyEnabled: true,
    history: { user: 'question', assistant: 'answer' },
  };
  handle.raw.exec(`CREATE TRIGGER reject_reply BEFORE UPDATE OF reply ON deliveries
    WHEN NEW.reply = 'interrupt' BEGIN SELECT RAISE(ABORT, 'injected failure'); END`);
  await assert.rejects(repo.stage(lease, 'interrupt', changes));
  assert.deepEqual(await repo.status('A'), { memories: 0, turns: 0, requestsToday: 1, historyEnabled: false });
  await repo.stage(lease, 'ok', changes);
  await repo.complete(lease);
  assert.deepEqual(await repo.status('A'), { memories: 1, turns: 1, requestsToday: 1, historyEnabled: true });
});

test('admission counts distinct allowed updates per owner, rolling minute and UTC day', async t => {
  const handle = openTestDb();
  t.after(handle.close);
  let now = 86_400 * 10 + 3600;
  const repo = new Repository(handle.db, () => now);
  async function admit(owner: string, id: number) {
    const result = requireWork(await repo.claim(owner, id, 1, 2));
    await repo.stage(result.lease, 'ok');
    await repo.complete(result.lease);
    return !result.limited;
  }
  assert.equal(await admit('A', 1), true);
  assert.equal((await repo.claim('A', 1, 1, 2)).kind, 'done');
  assert.equal(await admit('A', 2), false);
  assert.equal(await admit('B', 2), true);
  now += 60;
  assert.equal(await admit('A', 3), true);
  now += 60;
  assert.equal(await admit('A', 4), false);
  assert.equal((await repo.status('A')).requestsToday, 2);
  now = 86_400 * 11;
  assert.equal(await admit('A', 5), true);
  assert.equal((await repo.status('A')).requestsToday, 1);
});

test('staged replies expire, recent tombstones prevent replay, old delivery metadata expires', async t => {
  const handle = openTestDb();
  t.after(handle.close);
  let now = 2_000_000;
  const repo = new Repository(handle.db, () => now);
  const { lease } = requireWork(await repo.claim('A', 7));
  await repo.stage(lease, 'private reply', { memory: { op: 'save', category: 'note', text: 'remember long-term' } });
  now += 86_400;
  assert.equal((await repo.claim('A', 7)).kind, 'done');
  assert.equal(handle.raw.prepare('SELECT reply FROM deliveries').get()!.reply, null);
  now += 7 * 86_400;
  await repo.cleanup();
  assert.equal(handle.raw.prepare('SELECT count(*) AS n FROM deliveries').get()!.n, 0);
  const newId = await delivered(repo, 'A', 7, { memory: { op: 'save', category: 'note', text: 'new' } });
  assert.notEqual(newId, lease.memoryId);
  assert.equal((await repo.memories('A')).length, 2);
});

