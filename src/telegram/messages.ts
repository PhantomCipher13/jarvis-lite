import { voiceNote, type VoiceNote } from '../voice/audio.ts';
export interface InboundMessage {
  voice?: VoiceNote | null;
  owner: string;
  repliedRequest?: string;
  updateId: number;
  text: string;
}

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function externallyAttributed(message:Record<string,unknown>){
  return !!(message.forward_origin||message.forward_from||message.forward_from_chat||message.forward_sender_name||message.forward_date||message.is_automatic_forward||message.via_bot||message.sender_chat);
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
      chat.id !== sender.id || !allowed.has(String(sender.id)) || msg.business_connection_id || externallyAttributed(msg)) return null;
  if(msg.voice && !msg.text)return {owner:String(sender.id),updateId:data.update_id as number,text:'',voice:voiceNote(object(msg.voice))??null};
  if(typeof msg.text !== 'string' || !msg.text.trim())return null;
  const parent = object(msg.reply_to_message);
  const repliedRequest = object(parent.from).id === sender.id && object(parent.chat).id === chat.id &&
    !externallyAttributed(parent) && typeof parent.text === 'string' && parent.text.length <= 4096 ? parent.text.trim() : undefined;
  return { ...(repliedRequest ? {repliedRequest} : {}), owner: String(sender.id), updateId: data.update_id as number, text: msg.text.trim() };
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

export function numberedChunks(text: string): string[] {
  // New deliveries use paragraph, sentence and word boundaries. Legacy staged
  // replies retain their original splitter so a pre-upgrade cursor stays valid.
  if (text.length <= 3900) return [text];
  const parts: string[] = [];
  let rest = text;
  while (rest.length > 3900) {
    const prefix = rest.slice(0,3900);
    const boundary = ['\n\n','\n','. ',' '].map(mark => {
      const index = prefix.lastIndexOf(mark);
      return index < 0 ? 0 : index + mark.length;
    }).find(end => end >= 1800);
    let end = boundary ?? 3900;
    if (/[\uD800-\uDBFF]/.test(rest[end-1])) end--;
    parts.push(rest.slice(0,end));
    rest = rest.slice(end);
  }
  parts.push(rest);
  return parts.map((p,i) => '['+(i+1)+'/'+parts.length+']\n'+p);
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
