import { attachable, fullText, inferTopic, searchTerms, type Detail, type MemoryEdit } from './intelligence.ts';

export type SqlValue = string | number | null;

// The Worker receives a real D1 binding. Tests exercise this subset against SQLite.
export interface Statement {
  bind(...values: SqlValue[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface Database {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<{ results: unknown[]; meta: { changes: number } }[]>;
}

export const categories = ['preference', 'project', 'goal', 'decision', 'note', 'summary', 'reference', 'priority', 'constraint', 'obligation', 'task', 'idea', 'feedback', 'lesson'] as const;
export type Category = typeof categories[number];
export interface Memory { id: number; category: Category; text: string }
export type WebKey = `web:${string}`;
export interface Lease { owner: string; updateId: number | WebKey; token: string; memoryId: number }
export type Claim =
  | { kind: 'busy' }
  | { kind: 'done' }
  | { kind: 'work'; lease: Lease; limited: boolean }
  | { kind: 'send'; lease: Lease; reply: string; cursor: number; format: number };
export interface Changes {
  writes?: Statement[];
  memory?: MemoryEdit;
  history?: { user: string; assistant: string };
  historyEnabled?: boolean;
  clearHistory?: boolean;
  retentionDays?: number;
  pending?: string | null;
}
export interface HistoryMessage { role: 'user' | 'assistant'; text: string }
interface Delivery {
  id: number; state: 'work' | 'send' | 'done'; token: string | null;
  format_version: number; admitted: number; reply: string | null; cursor: number;
}

const DAY = 86_400;
const LEASE = 120;
const HISTORY_TURNS = 6;
const ownedLease = 'owner = ? AND update_id = ? AND token = ? AND lease_until > ?';
const workGuard = `EXISTS (SELECT 1 FROM deliveries WHERE ${ownedLease} AND state = 'work')`;
const utcDayStart = (now: number) => now - now % DAY;

export class Repository {
  readonly db: Database;
  private readonly now: () => number;

  constructor(db: Database, now: () => number = () => Math.floor(Date.now() / 1000)) {
    this.db = db;
    this.now = now;
  }

  private sql(query: string, ...values: SqlValue[]): Statement {
    return this.db.prepare(query).bind(...values);
  }

  private expiryStatements(now: number): Statement[] {
    return [
      this.sql(`UPDATE memories SET archived = 'owner retention period', share_provider = NULL
        WHERE rowid IN (SELECT rowid FROM memories WHERE archived IS NULL AND archive_after <= ? LIMIT 64)`, now),
      this.sql('DELETE FROM pending_plans WHERE rowid IN (SELECT rowid FROM pending_plans WHERE expires_at <= ? LIMIT 64)', now),
      this.sql('DELETE FROM turns WHERE rowid IN (SELECT rowid FROM turns WHERE created_at <= ? - 86400 * coalesce((SELECT retention_days FROM owner_settings WHERE owner = turns.owner),7) LIMIT 64)', now),
      this.sql(`UPDATE deliveries SET state = 'done', reply = NULL, token = NULL, lease_until = 0
                WHERE id IN (SELECT id FROM deliveries WHERE state <> 'done' AND created_at <= ? AND lease_until <= ? LIMIT 64)`, now - DAY, now),
      this.sql('DELETE FROM deliveries WHERE id IN (SELECT id FROM deliveries WHERE created_at <= ? LIMIT 64)', now - 8 * DAY),
    ];
  }

  async cleanup(): Promise<void> {
    const now=this.now();
    await this.db.batch([...this.expiryStatements(now),
      this.sql(`UPDATE executive_jobs SET state=CASE WHEN cursor>0 OR state='running' THEN 'partially completed' ELSE 'failed' END,
        reason=CASE WHEN state='running' THEN 'Execution deadline expired; interrupted outcome requires review.' ELSE 'Execution deadline expired.' END,
        token=NULL,lease_until=0 WHERE rowid IN (SELECT rowid FROM executive_jobs WHERE expires<=? AND lease_until<=?
        AND needs_tool IS NULL AND state IN ('pending','running','awaiting approval') LIMIT 64)`,now,now),
      this.sql('DELETE FROM action_approvals WHERE rowid IN (SELECT rowid FROM action_approvals WHERE expires < ? - 86400 LIMIT 64)',now),
      this.sql("DELETE FROM executive_jobs WHERE rowid IN (SELECT rowid FROM executive_jobs WHERE expires < ? - 604800 AND (needs_tool IS NULL OR state<>'pending') LIMIT 64)",now),
      this.sql('DELETE FROM import_previews WHERE rowid IN (SELECT rowid FROM import_previews WHERE expires_at<=? LIMIT 64)',now)]);
  }

  async claim(owner: string, updateId: number, perMinute = 12, perDay = 90): Promise<Claim> {
    const now = this.now();
    const token = crypto.randomUUID();
    // The entire batch is transactional on D1. A retry reuses its original admission
    // decision. Only one active lease per owner can change memory or send a reply.
    const results = await this.db.batch([
      ...this.expiryStatements(now),
      this.sql(`INSERT INTO deliveries (owner, update_id, created_at, admitted)
        SELECT ?, ?, ?, (
          (SELECT count(*) FROM deliveries WHERE owner = ? AND admitted = 1 AND created_at > ?) < ?
          AND (SELECT count(*) FROM deliveries WHERE owner = ? AND admitted = 1 AND created_at >= ?) < ?
        ) WHERE NOT EXISTS (SELECT 1 FROM deliveries WHERE owner = ? AND update_id = ?)`,
        owner, updateId, now, owner, now - 60, perMinute, owner, utcDayStart(now), perDay, owner, updateId),
      // Revoke expired tokens even when a different update is next. A delayed
      // statement from the previous Worker may carry an earlier timestamp.
      this.sql(`UPDATE deliveries SET token = NULL, lease_until = 0
        WHERE owner = ? AND lease_until > 0 AND lease_until <= ?`, owner, now),
      this.sql(`UPDATE deliveries SET token = ?, lease_until = ?
        WHERE owner = ? AND update_id = ? AND state <> 'done' AND lease_until <= ?
        AND NOT EXISTS (SELECT 1 FROM deliveries WHERE owner = ? AND lease_until > ?)`,
        token, now + LEASE, owner, updateId, now, owner, now),
      this.sql('SELECT id, state, token, admitted, reply, cursor, format_version FROM deliveries WHERE owner = ? AND update_id = ?', owner, updateId),
    ]);
    const row = results[results.length - 1]!.results[0] as Delivery;
    if (row.state === 'done') return { kind: 'done' };
    if (row.token !== token) return { kind: 'busy' };
    const lease = { owner, updateId, token, memoryId: row.id };
    if (row.state === 'send') return { kind: 'send', lease, reply: row.reply!, cursor: row.cursor, format: row.format_version };
    return { kind: 'work', lease, limited: row.admitted === 0 };
  }

  // Web is at-most-once. Never reclaim a key after a timeout or replay a
  // stored private answer. Only admitted requests consume a ledger row.
  async claimWeb(owner:string, updateId:WebKey, perMinute:number, perDay:number) {
    const now=this.now(), token=crypto.randomUUID();
    const result=await this.db.batch([
      ...this.expiryStatements(now),
      // Fence a delayed Telegram or scheduler batch before crossing channels.
      this.sql(`UPDATE deliveries SET token=NULL, lease_until=0
        WHERE owner=? AND lease_until>0 AND lease_until<=?`,owner,now),
      this.sql(`INSERT OR IGNORE INTO deliveries(owner, update_id, created_at, admitted, token, lease_until)
        SELECT ?,?,?,1,?,?
        WHERE NOT EXISTS (SELECT 1 FROM deliveries WHERE owner=? AND lease_until>?)
        AND (SELECT count(*) FROM deliveries WHERE owner=? AND admitted=1 AND created_at>?)<?
        AND (SELECT count(*) FROM deliveries WHERE owner=? AND admitted=1 AND created_at>=?)<?`,
        owner,updateId,now,token,now+LEASE,owner,now,owner,now-60,perMinute,owner,utcDayStart(now),perDay),
      this.sql('SELECT id,token FROM deliveries WHERE owner=? AND update_id=?',owner,updateId),
      this.sql('SELECT 1 FROM deliveries WHERE owner=? AND lease_until>? LIMIT 1',owner,now)
    ]);
    const row=result.at(-2)!.results[0] as Pick<Delivery,'id'|'token'>|undefined;
    if (!row) return {kind:result.at(-1)!.results.length?'busy':'limited'} as const;
    if (row.token!==token) return {kind:'duplicate'} as const;
    return {kind:'work',lease:{owner,updateId,token,memoryId:row.id}} as const;
  }

  async stage(lease: Lease, reply: string, changes: Changes = {}): Promise<void> {
    const now = this.now();
    const { owner, updateId, token, memoryId } = lease;
    const guard = [owner, updateId, token, now] as const;
    const statements: Statement[] = [];
    if (changes.writes?.length) {
      // Abort the entire D1 transaction before any extension write on a stale delivery lease.
      statements.push(this.sql(`SELECT CASE WHEN ${workGuard} THEN 1 ELSE json('expired lease') END`,...guard), ...changes.writes);
    }
    if(changes.memory?.op==='delete'){
      statements.push(this.sql(`UPDATE executive_tasks SET milestone=NULL WHERE owner=? AND milestone IN (SELECT id FROM milestones WHERE owner=? AND goal=?) AND ${workGuard}`,owner,owner,changes.memory.id,...guard));
    }
    if (changes.memory) statements.push(this.memoryMutation(lease, now, changes.memory));

    if (changes.retentionDays !== undefined) {
      statements.push(this.sql(`INSERT INTO owner_settings(owner,history_enabled,retention_days) SELECT ?,0,? WHERE ${workGuard}
        ON CONFLICT(owner) DO UPDATE SET retention_days=excluded.retention_days`,owner,changes.retentionDays,...guard));
      statements.push(this.sql(`DELETE FROM turns WHERE owner=? AND created_at <= ? AND ${workGuard}`,owner,now-changes.retentionDays*DAY,...guard));
    }
    if (changes.pending !== undefined || changes.clearHistory || changes.historyEnabled === false) {
      statements.push(this.sql(`DELETE FROM pending_plans WHERE owner=? AND ${workGuard}`,owner,...guard));
      if (changes.pending) statements.push(this.sql(`INSERT INTO pending_plans(owner,payload,expires_at) SELECT ?,?,? WHERE ${workGuard}`,owner,changes.pending,now+DAY,...guard));
    }
    if (changes.historyEnabled !== undefined) {
      statements.push(this.sql(`INSERT INTO owner_settings (owner, history_enabled) SELECT ?, ? WHERE ${workGuard}
        ON CONFLICT (owner) DO UPDATE SET history_enabled = excluded.history_enabled`,
        owner, Number(changes.historyEnabled), ...guard));
    }
    if (changes.clearHistory || changes.historyEnabled === false) {
      statements.push(this.sql(`DELETE FROM turns WHERE owner = ? AND ${workGuard}`, owner, ...guard));
    }
    if (changes.history) {
      statements.push(this.sql(`INSERT INTO turns (owner, id, user_text, assistant_text, created_at)
        SELECT ?, ?, ?, ?, ? WHERE ${workGuard}
        AND EXISTS (SELECT 1 FROM owner_settings WHERE owner = ? AND history_enabled = 1)`,
        owner, memoryId, changes.history.user.slice(0, 2000), changes.history.assistant.slice(0, 2000), now, ...guard, owner));
      statements.push(this.sql(`DELETE FROM turns WHERE owner = ? AND id IN
        (SELECT id FROM turns WHERE owner = ? ORDER BY created_at DESC, id DESC LIMIT -1 OFFSET ?)
        AND ${workGuard}`, owner, owner, HISTORY_TURNS, ...guard));
    }
    // Web responses are returned only after the same atomic write fence.
    statements.push(typeof updateId==='string'
      ? this.sql(`UPDATE deliveries SET state='done', token=NULL, lease_until=0
          WHERE ${ownedLease} AND state='work'`,...guard)
      : this.sql(`UPDATE deliveries SET state = 'send', format_version = 1, reply = ?, lease_until = ?
          WHERE ${ownedLease} AND state = 'work'`, reply, now + LEASE, ...guard));
    const result = await this.db.batch(statements);
    if (result[result.length - 1]!.meta.changes !== 1) throw new Error('Delivery lease expired');
  }

  async checkpoint(lease: Lease, cursor: number): Promise<void> {
    const now = this.now();
    const result = await this.sql(`UPDATE deliveries SET cursor = ?, lease_until = ?
      WHERE ${ownedLease} AND state = 'send' AND cursor < ?`,
      cursor, now + LEASE, lease.owner, lease.updateId, lease.token, now, cursor).run();
    if (result.meta.changes !== 1) throw new Error('Delivery cursor or lease changed');
  }

  async complete(lease: Lease): Promise<void> {
    const result = await this.sql(`UPDATE deliveries SET state = 'done', reply = NULL, token = NULL, lease_until = 0
      WHERE ${ownedLease} AND state = 'send'`, lease.owner, lease.updateId, lease.token, this.now()).run();
    if (result.meta.changes !== 1) throw new Error('Delivery lease expired');
  }

  async release(lease: Lease): Promise<void> {
    await this.sql('UPDATE deliveries SET token = NULL, lease_until = 0 WHERE owner = ? AND update_id = ? AND token = ?',
      lease.owner, lease.updateId, lease.token).run();
  }

  private memoryMutation(lease: Lease, now: number, m: MemoryEdit): Statement {
    const guard = [lease.owner, lease.updateId, lease.token, now] as const;
    if (m.op === 'save') {
      const source = m.source ?? 'owner';
      return this.sql(`INSERT INTO memories (owner,id,category,text,created_at,updated_at,source,confirmed,topic,details)
        SELECT ?,?,?,?,?,?,?,?,?,? WHERE ${workGuard}`,
        lease.owner, lease.memoryId, m.category, m.text, now, now, source, Number(source !== 'inference'),
        inferTopic(m.text), JSON.stringify(m.details ?? {}), ...guard);
    }
    const where = `owner = ? AND id = ? AND ${workGuard}`;
    const anchor = [lease.owner, m.id, ...guard] as const;
    const update = (assignment: string, ...values: SqlValue[]) =>
      this.sql(`UPDATE memories SET ${assignment} WHERE ${where}`, ...values, ...anchor);
    switch (m.op) {
      case 'delete': return this.sql(`DELETE FROM memories WHERE ${where}`, ...anchor);
      case 'edit': return update('text = ?, topic = ?, updated_at = ?, share_provider = NULL', m.text, inferTopic(m.text), now);
      case 'confirm': return update('confirmed = 1, updated_at = ?', now);
      case 'share': return this.sql(`UPDATE memories SET share_provider = ? WHERE ${where}
        AND confirmed = 1 AND restricted = 0 AND archived IS NULL AND (archive_after IS NULL OR archive_after > ?)`,
        m.provider, ...anchor, now);
      case 'unshare': return update('share_provider = NULL');
      case 'restrict': return update('restricted = ?, share_provider = NULL', Number(m.value));
      case 'archive': return update('archived = ?, share_provider = NULL', m.reason);
      case 'restore': return update('archived = NULL, archive_after = NULL, share_provider = NULL, updated_at = ?', now);
      case 'topic': return update('topic = ?, updated_at = ?', m.value, now);
      case 'importance': return update('importance = ?', m.value);
      case 'retain': return update('archive_after = ?', m.days === null ? null : now + DAY * m.days);
      case 'journalset': return this.sql(`UPDATE memories SET details = json_set(details,?,?), updated_at = ?, share_provider = NULL
        WHERE ${where} AND source = 'journal'`, '$.' + m.field, m.value, now, ...anchor);
    }
  }

  detail(owner: string, id: number): Promise<Detail | null> {
    return this.sql('SELECT * FROM memories WHERE owner = ? AND id = ?', owner, id).first<Detail>();
  }

  async memory(owner: string, id: number): Promise<Memory | null> {
    const row = await this.detail(owner,id);
    return row ? { id: row.id, category: row.category, text: fullText(row) } : null;
  }

  // Explicit /ask may attach a local-only item once. Restricted or archived rows
  // and grants to a different provider are ineligible even for an explicit request.
  async canAsk(owner: string, id: number, target: string): Promise<Memory | null> {
    if (!target) return null;
    const row = await this.sql(`SELECT * FROM memories WHERE owner = ? AND id = ? AND restricted = 0
      AND archived IS NULL AND (archive_after IS NULL OR archive_after > ?)
      AND (share_provider IS NULL OR share_provider = ?)`, owner, id, this.now(), target).first<Detail>();
    return row ? attachable(row) : null;
  }

  async relevant(owner: string, query: string, target: string, alignment = false): Promise<Memory[]> {
    const words = searchTerms(query);
    if (!target || (!words.length && !alignment)) return [];
    const terms = words.map(() => "(instr(lower(text || ' ' || topic || ' ' || details || ' ' || category), ?) > 0)");
    const focus = alignment ? "(category IN ('priority','constraint','obligation','goal','project'))" : '0';
    const score = [...terms, focus].join(' + ');
    // Restrict permissions before fetching text; known credential patterns receive
    // a second local check before any selected record leaves the repository.
    const rows = await this.sql(`SELECT * FROM (
        SELECT *, ${score} AS score FROM memories WHERE owner = ? AND share_provider = ?
        AND confirmed = 1 AND restricted = 0 AND archived IS NULL AND (archive_after IS NULL OR archive_after > ?)
      ) WHERE score > 0 ORDER BY score DESC,
      CASE importance WHEN 'high' THEN 2 WHEN 'normal' THEN 1 ELSE 0 END DESC, updated_at DESC, id DESC LIMIT 10`,
      ...words, owner, target, this.now()).all<Detail>();
    // SQLite instr() can match "art" inside "cart". Prefer whole words
    // inside the already permission-filtered shortlist and retain SQL tie order.
    const selected = rows.results.map(row=>{
      const tokens=new Set((row.text+' '+row.topic+' '+row.details+' '+row.category)
        .normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}+#-]*/gu));
      const hits=words.filter(word=>tokens.has(word)).length;
      const priority=alignment&&['priority','constraint','obligation','goal','project'].includes(row.category);
      return {row,hits,priority};
    }).filter(x=>x.hits||x.priority).sort((a,b)=>b.hits-a.hits)
      .map(({row}) => attachable(row,1000)).filter((item): item is Memory => item !== null).slice(0,4);
    const firstDecision = selected.findIndex(item => item.category === 'decision');
    if (firstDecision < 0 || firstDecision >= 3) return selected;
    // A lesson can be relevant through the decision it evaluates. Both the decision
    // and its feedback must independently pass the owner's current sharing policy.
    const feedback = await this.sql(`SELECT * FROM memories WHERE owner = ? AND source = 'feedback'
      AND json_extract(details,'$.decision') = ?
      AND share_provider = ? AND confirmed = 1 AND restricted = 0 AND archived IS NULL
      AND (archive_after IS NULL OR archive_after > ?) ORDER BY updated_at DESC, id DESC LIMIT 4`,
      owner, '#' + selected[firstDecision].id, target, this.now()).all<Detail>();
    const lesson = feedback.results.map(row => attachable(row,1000)).find(item => item !== null);
    if (lesson && !selected.some(item => item.id === lesson.id)) {
      selected.splice(firstDecision + 1,0,lesson);
    }
    return selected.slice(0,4);
  }

  async maintenance(owner: string, page: number, proactive = false): Promise<{ id: number; issues: string[] }[]> {
    const now = this.now();
    const visible=(alias:'m'|'x')=>proactive ? ` AND ${alias}.restricted=0 AND (${alias}.archive_after IS NULL OR ${alias}.archive_after>unixepoch())` : '';
    const rows = await this.sql(`SELECT m.*,
        (SELECT x.id FROM memories x WHERE x.owner = m.owner AND x.category = m.category AND x.archived IS NULL${visible('x')}
          AND lower(trim(x.text)) = lower(trim(m.text)) AND x.details = m.details AND x.id < m.id ORDER BY x.id LIMIT 1) AS duplicate,
        (SELECT x.id FROM memories x WHERE x.owner = m.owner AND x.category = m.category AND x.archived IS NULL${visible('x')}
          AND m.topic <> '' AND x.topic = m.topic AND lower(trim(x.text)) <> lower(trim(m.text)) AND x.id <> m.id
          ORDER BY x.id LIMIT 1) AS conflict
      FROM memories m WHERE m.owner = ? AND m.archived IS NULL${visible('m')} ORDER BY m.id DESC LIMIT 10 OFFSET ?`,
      owner, (page - 1) * 10).all<Detail & { duplicate: number | null; conflict: number | null }>();
    return rows.results.map(row => {
      const issues: string[] = [];
      if (row.duplicate !== null) issues.push('possible duplicate of #' + row.duplicate);
      if (row.conflict !== null) issues.push('different value on the same topic as #' + row.conflict);
      if (row.updated_at <= now - 90 * DAY) issues.push('last updated over 90 days ago; verify accuracy');
      if (row.importance === 'low' || (!row.confirmed && row.updated_at <= now - 30 * DAY)) issues.push('review continued relevance');
      if (['task','project','obligation'].includes(row.category) && /^(?:\[x\]|done\b|completed\b|finished\b)/i.test(row.text))
        issues.push('appears completed; confirm with /done');
      return { id: row.id, issues };
    });

  }

  async memories(owner: string, options: { category?: Category; query?: string; page?: number; archived?: boolean; source?: string } = {}): Promise<Memory[]> {
    const { category, query, page = 1 } = options;
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger((page - 1) * 10)) throw new Error('Invalid page');
    const clauses = ['owner = ?', options.archived ? 'archived IS NOT NULL' : 'archived IS NULL'];
    const params: SqlValue[] = [owner];
    if (category) { clauses.push('category = ?'); params.push(category); }
    if (options.source) { clauses.push('source = ?'); params.push(options.source); }
    if (query) { clauses.push("instr(lower(text || ' ' || details), lower(?)) > 0"); params.push(query); }
    const records = await this.sql(`SELECT id, category, text FROM memories WHERE ${clauses.join(' AND ')}
      ORDER BY updated_at DESC, id DESC LIMIT 10 OFFSET ?`, ...params, (page - 1) * 10).all<Memory>();
    return records.results;
  }

  async settings(owner: string) {
    return await this.sql('SELECT history_enabled,retention_days FROM owner_settings WHERE owner=?',owner)
      .first<{history_enabled:number;retention_days:number}>() ?? {history_enabled:0,retention_days:7};
  }
  async retention(owner:string) { return (await this.settings(owner)).retention_days; }

  async pending(owner: string) {
    const row = await this.sql('SELECT payload FROM pending_plans WHERE owner=? AND expires_at>?',owner,this.now()).first<{payload:string}>();
    return row?.payload;
  }

  async history(owner: string): Promise<HistoryMessage[]> {
    const rows = await this.sql(`SELECT user_text, assistant_text FROM turns WHERE owner = ? AND created_at > ?
      ORDER BY created_at DESC, id DESC LIMIT ?`, owner, this.now() - (await this.retention(owner)) * DAY, HISTORY_TURNS)
      .all<{ user_text: string; assistant_text: string }>();
    return rows.results.reverse().flatMap(row => [
      { role: 'user' as const, text: row.user_text },
      { role: 'assistant' as const, text: row.assistant_text },
    ]);
  }

  async status(owner: string) {
    const now = this.now();
    const row = await this.sql(`SELECT
      (SELECT count(*) FROM memories WHERE owner = ?) AS memories,
      (SELECT count(*) FROM turns WHERE owner = ? AND created_at > ?) AS turns,
      (SELECT count(*) FROM deliveries WHERE owner = ? AND admitted = 1 AND created_at >= ?) AS requestsToday,
      coalesce((SELECT history_enabled FROM owner_settings WHERE owner = ?), 0) AS historyEnabled`,
      owner, owner, now - 7 * DAY, owner, utcDayStart(now), owner)
      .first<{ memories: number; turns: number; requestsToday: number; historyEnabled: number }>();
    if (!row) throw new Error('Storage status unavailable');
    return { ...row, historyEnabled: row.historyEnabled === 1 };
  }
}

