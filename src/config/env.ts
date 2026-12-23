import type { Database } from '../memory/repository.ts';

export interface Env {
  DB: Database;
  WEB_ENABLED?: string;
  WEB_ORIGIN?: string;
  WEB_OWNER_ID?: string;
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  ACCESS_SUB?: string;
  ACCESS_EMAIL?: string;
  CALENDAR_ENABLED?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  CALENDAR_ENCRYPTION_KEY?: string;
  CALENDAR_REDIRECT_URI?: string;
  VOICE_ENABLED?: string;
  AI?: import('../voice/worker.ts').SpeechBinding;
  PROACTIVE_PAUSED?: string;
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_WEBHOOK_SECRET: string;
  TELEGRAM_OWNER_IDS: string;
  PRIMARY_INFERENCE?: string;
  SECONDARY_INFERENCE?: string;
  WORKERS_INFERENCE_ENABLED?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_TIMEOUT_MS?: string;
  TAVILY_API_KEY?: string;
  MAX_MODEL_CALLS_PER_DAY?: string;
  MAX_SEARCHES_PER_DAY?: string;
  MAX_OUTPUT_TOKENS_PER_DAY?: string;
  MAX_OUTPUT_TOKENS_PER_CALL?: string;
  MAX_EXTERNAL_CALLS_PER_UPDATE?: string;
  MAX_EXECUTION_MS?: string;
  RESEARCH_CACHE_SECONDS?: string;
}

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
export const MINUTE_LIMIT = 12;
export const DAY_LIMIT = 90;
export const MAX_INPUT = 3000;

export function owners(value: string | undefined): Set<string> {
  const ids = (value ?? '').split(',').map((id) => id.trim());
  if (ids.some((id) => !/^[1-9]\d{0,15}$/.test(id) || !Number.isSafeInteger(Number(id)))) {
    throw new Error('Invalid owner configuration');
  }
  return new Set(ids);
}
