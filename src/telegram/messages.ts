export interface InboundMessage {
  owner: string;
  updateId: number;
  text: string;
}

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export function privateMessage(update: unknown, allowed: Set<string>): InboundMessage | null {
  const data = object(update);
  const msg = object(data.message);
  const sender = object(msg.from);
  const chat = object(msg.chat);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(data.update_id) || (data.update_id as number) < 0 ||
      typeof msg.date !== 'number' || !Number.isSafeInteger(msg.date) || msg.date < now - 86_400 || msg.date > now + 300 ||
      !Number.isSafeInteger(sender.id) || sender.is_bot !== false || chat.type !== 'private' ||
      chat.id !== sender.id || !allowed.has(String(sender.id)) || msg.business_connection_id ||
      typeof msg.text !== 'string' || !msg.text.trim()) return null;
  return { owner: String(sender.id), updateId: data.update_id as number, text: msg.text.trim() };
}

// Slices are measured in UTF-16 units, conservatively below Telegram's limit.
// Never break a surrogate pair. The chunk sequence must be stable across retries.
export function chunks(text: string): string[] {
  const result: string[] = [];
  let rest = text;
  while (rest.length > 3900) {
    let end = rest.lastIndexOf('\n', 3899) + 1;
    if (end < 1800) end = 3900;
    if (/[\uD800-\uDBFF]/.test(rest.charAt(end - 1))) end--;
    result.push(rest.slice(0, end));
    rest = rest.slice(end);
  }
  if (rest) result.push(rest);
  return result;
}

export async function sendText(token: string, owner: string, text: string, fetcher: typeof fetch) {
  const response = await fetcher('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: owner, text, link_preview_options: { is_disabled: true } }),
    signal: AbortSignal.timeout(6000),
    redirect: 'manual',
  });
  if (!response.ok || object(await response.json()).ok !== true) throw new Error('Telegram delivery failed');
}
