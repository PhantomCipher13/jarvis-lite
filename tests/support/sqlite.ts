import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { Database, SqlValue, Statement } from '../../src/memory/repository.ts';

const migrationDirectory = new URL('../../migrations/', import.meta.url);
const migrations = readdirSync(migrationDirectory).filter(file => file.endsWith('.sql')).sort();

class SqliteStatement implements Statement {
  readonly raw: DatabaseSync;
  readonly query: string;
  readonly parameters: SqlValue[];

  constructor(raw: DatabaseSync, query: string, parameters: SqlValue[] = []) {
    this.raw = raw;
    this.query = query;
    this.parameters = parameters;
  }

  bind(...parameters: SqlValue[]): SqliteStatement {
    return new SqliteStatement(this.raw, this.query, parameters);
  }

  async all<T>() {
    return { results: this.raw.prepare(this.query).all(...this.parameters) as T[] };
  }

  async first<T>(): Promise<T | null> {
    const row = this.raw.prepare(this.query).get(...this.parameters);
    return row ? { ...row } as T : null;
  }

  async run() {
    const { changes } = this.raw.prepare(this.query).run(...this.parameters);
    return { meta: { changes: Number(changes) } };
  }

  execute() {
    const prepared = this.raw.prepare(this.query);
    if (prepared.columns().length) return { results: prepared.all(...this.parameters), meta: { changes: 0 } };
    return { results: [], meta: { changes: Number(prepared.run(...this.parameters).changes) } };
  }
}

// Use SQLite's real engine, constraints and transactions; HTTP providers are mocked separately.
export function openTestDb(path = ':memory:', through?: string) {
  const raw = new DatabaseSync(path);
  raw.exec('CREATE TABLE IF NOT EXISTS test_migrations (name TEXT PRIMARY KEY)');
  for (const file of migrations) {
    if ((through && file > through) || raw.prepare('SELECT 1 FROM test_migrations WHERE name = ?').get(file)) continue;
    raw.exec('BEGIN');
    try {
      raw.exec(readFileSync(new URL(file, migrationDirectory), 'utf8'));
      raw.prepare('INSERT INTO test_migrations VALUES (?)').run(file);
      raw.exec('COMMIT');
    } catch (error) {
      raw.exec('ROLLBACK');
      raw.close();
      throw error;
    }
  }
  const db: Database = {
    prepare: query => new SqliteStatement(raw, query),
    async batch(statements) {
      raw.exec('BEGIN');
      try {
        const results = statements.map(statement => (statement as SqliteStatement).execute());
        raw.exec('COMMIT');
        return results;
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { raw, db, close: () => raw.close() };
}

