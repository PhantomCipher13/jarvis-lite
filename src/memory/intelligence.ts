import type { Category, Memory } from './repository.ts';
import { looksSensitive } from '../security/input.ts';

export const journalFields = ['alternatives','assumptions','recommendation','choice','expected','actual','lessons'] as const;
export type JournalField = typeof journalFields[number];
export type MemorySource = 'legacy' | 'owner' | 'inference' | 'journal' | 'feedback';
export type Importance = 'low' | 'normal' | 'high';
export interface Detail extends Memory {
  created_at: number; updated_at: number; source: MemorySource; confirmed: number; restricted: number;
  share_provider: string | null; topic: string; importance: Importance; archived: string | null;
  archive_after: number | null; details: string;
}
export type MemoryEdit =
  | { op: 'save'; category: Category; text: string; source?: Exclude<MemorySource,'legacy'>; details?: Record<string,string> }
  | { op: 'edit'; id: number; text: string }
  | { op: 'delete' | 'confirm' | 'unshare' | 'restore'; id: number }
  | { op: 'share'; id: number; provider: string }
  | { op: 'restrict'; id: number; value: boolean }
  | { op: 'archive'; id: number; reason: string }
  | { op: 'topic'; id: number; value: string }
  | { op: 'importance'; id: number; value: Importance }
  | { op: 'retain'; id: number; days: number | null }
  | { op: 'journalset'; id: number; field: JournalField; value: string };

export function inferTopic(text: string): string {
  // "Weekend hours: 8" is an explicit key/value statement. Free prose gets no guessed key.
  return /^([^:=\n]{2,60})\s*[:=](?!\/\/)\s*\S/u.exec(text)?.[1]?.trim().toLowerCase() ?? '';
}

export function fullText(row: Pick<Detail,'text'|'source'|'details'>): string {
  const fields: Record<string,string> = JSON.parse(row.details);
  const text = row.source === 'journal' ? 'Objective: ' + row.text : row.text;
  return [text, ...Object.entries(fields).map(([key,value]) => key + ': ' + value)].join('\n');
}

export function attachable(row: Detail, limit?: number): Memory | null {
  const text = fullText(row);
  if (looksSensitive(text)) return null;
  // Leave room for each structured field, including measured outcomes and lessons.
  const lines = text.split('\n');
  const snippet = limit && text.length > limit
    ? (row.source === 'journal' ? lines.map(line => line.slice(0, Math.max(1, Math.floor(limit / lines.length) - 1))).join('\n') : text).slice(0,limit)
    : text;
  return { id: row.id, category: row.category, text: row.confirmed ? snippet : 'Unconfirmed interpretation: ' + snippet };
}

const stopWords = new Set('a an the what which how should would could can do does with for and or to of my me i is it that this now in on about from are am be as at by your our most more will help want have some today please better decide between advice'.split(' '));
export function searchTerms(query: string): string[] {
  const words = query.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}][\p{L}\p{N}+#-]*/gu) ?? [];
  return [...new Set(words.filter(word => word.length >= 2 && !stopWords.has(word)))].slice(0,10);
}

export function sameContent(a: Detail, b: Detail): boolean {
  const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g,' ');
  return a.id !== b.id && a.category === b.category && a.source === b.source &&
    normalize(fullText(a)) === normalize(fullText(b)) && a.restricted === b.restricted &&
    a.share_provider === b.share_provider && a.confirmed === b.confirmed;
}

