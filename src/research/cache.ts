import type { Database } from "../memory/repository.ts";
import { preparePublicQuery } from "./query.ts";

function ttl(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 86_400) {
    throw new RangeError("Research cache retention must be 0 to 86400 whole seconds.");
  }
  return value;
}

async function queryHash(owner: string, query: string): Promise<string> {
  // Preserve case: site paths, model identifiers and names can be case-sensitive.
  const canonical = JSON.stringify(["tavily-v021", owner, preparePublicQuery(query).replace(/\s+/g, " ")]);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical)));
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

export class ResearchCache {
  private readonly db: Database;
  private readonly now: () => number;

  constructor(db: Database, nowSeconds: () => number = () => Math.floor(Date.now() / 1000)) {
    this.db = db;
    this.now = nowSeconds;
  }

  async get(owner: string, query: string, ttlSeconds: number): Promise<string | null> {
    if (!ttl(ttlSeconds)) return null;
    const now = this.now();
    const key = await queryHash(owner, query);
    const row = await this.db.prepare(
      "SELECT report FROM research_cache WHERE owner = ? AND query_hash = ? AND expires_at > ? AND created_at > ?",
    ).bind(owner, key, now, now - ttlSeconds).first<{ report: string }>();
    return row ? "Cached research · original retrieval date below\n\n" + row.report : null;
  }

  async put(owner: string, query: string, reply: string, ttlSeconds: number): Promise<void> {
    if (!ttl(ttlSeconds) || reply.length > 6000 || !/^Web excerpts retrieved \d{4}-\d{2}-\d{2} UTC\n/.test(reply)
      || !/\n\[1\] .+\n“.+”\nhttps?:\/\/\S+/.test(reply)) return;
    const now = this.now();
    const key = await queryHash(owner, query);
    await this.db.batch([
      this.db.prepare("DELETE FROM research_cache WHERE owner = ? AND expires_at <= ?").bind(owner, now),
      this.db.prepare("INSERT INTO research_cache(owner,query_hash,report,created_at,expires_at) VALUES(?,?,?,?,?) "
        + "ON CONFLICT(owner,query_hash) DO UPDATE SET report=excluded.report,created_at=excluded.created_at,expires_at=excluded.expires_at")
        .bind(owner, key, reply, now, now + ttlSeconds),
      this.db.prepare("DELETE FROM research_cache WHERE owner = ? AND rowid IN (SELECT rowid FROM research_cache "
        + "WHERE owner = ? ORDER BY created_at DESC, rowid DESC LIMIT -1 OFFSET 16)").bind(owner, owner),
    ]);
  }

  async clear(owner: string): Promise<void> {
    await this.db.prepare("DELETE FROM research_cache WHERE owner = ?").bind(owner).run();
  }

  async cleanup(): Promise<void> {
    await this.db.prepare("DELETE FROM research_cache WHERE rowid IN (SELECT rowid FROM research_cache WHERE expires_at <= ? LIMIT 64)").bind(this.now()).run();
  }
}
