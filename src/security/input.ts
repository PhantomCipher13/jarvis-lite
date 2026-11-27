// Common credential formats only. Free-form text cannot be classified reliably.
export function looksLikeCredential(text: string): boolean {
  return /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:AIza[\w-]{28,}|(?:gh[pousr]_|github_pat_|tvly-|sk-)[\w-]{16,}|\d{6,}:\w[\w-]{25,})|\b(?:password|passwd|api[_ -]?key|access[_ -]?token|client[_ -]?secret)\s*[:=]\s*\S+/i.test(text);
}

export function looksSensitive(text: string): boolean {
  return looksLikeCredential(text) ||
    /\b(?:confidential|internal[- ]only|do not (?:send|share|upload)|keep (?:this|it) (?:private|local)|offline only|my (?:passport|home address|phone number|bank account)|private (?:client|repo(?:sitory)?|document|contract)|social security number)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(text);
}

export async function authenticates(header: string | null, secret: string): Promise<boolean> {
  if (!header || !/^[\w-]{32,256}$/.test(secret) || header.length > 256) return false;
  const encoder = new TextEncoder();
  const [left, right] = await Promise.all([header, secret].map(async (s) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(s)))));
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}
