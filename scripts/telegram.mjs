import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const usage = 'Usage: telegram.mjs owner-id | set <https://host/telegram> [--replace] | info <https://host/telegram>';

function webhookUrl(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error(usage);
  }
  if (url.protocol !== 'https:' || url.pathname !== '/telegram' || url.username ||
      url.password || url.search || url.hash || url.port) {
    throw new Error('Use your public HTTPS Worker URL ending in /telegram on port 443, with no credentials, query or fragment.');
  }
  return url.href;
}

function report(info, expected, write) {
  const matches = info.url === expected;
  write(matches ? 'Webhook URL matches.' : info.url ? 'A different webhook is configured.' : 'No webhook is registered.');
  write(`Pending updates: ${info.pending_update_count}`);
  if (Number.isSafeInteger(info.last_error_date) && info.last_error_date > 0) {
    write(`Last delivery error (UTC): ${new Date(info.last_error_date * 1000).toISOString()}. Check whether it predates your latest successful reply.`);
  }
  return matches ? 0 : 1;
}

// Accept only fixed API methods. HTTP error bodies and exception messages can contain sensitive data.
export async function runTelegram(args, env, {
  fetcher = fetch, write = console.log, wait = sleep, challenge = () => randomBytes(12).toString('hex'),
} = {}) {
  const [command, address, flag] = args;
  const valid = (command === 'owner-id' && args.length === 1) ||
    (command === 'info' && args.length === 2) ||
    (command === 'set' && (args.length === 2 || (args.length === 3 && flag === '--replace')));
  if (!valid) throw new Error(usage);
  const expected = command === 'owner-id' ? null : webhookUrl(address);
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!/^\d{1,20}:[A-Za-z0-9_-]{20,}$/.test(token ?? '')) throw new Error('Set TELEGRAM_BOT_TOKEN to the token from BotFather.');
  const secret = env.TELEGRAM_WEBHOOK_SECRET;
  if (command === 'set' && !/^[A-Za-z0-9_-]{32,256}$/.test(secret ?? '')) {
    throw new Error('Set TELEGRAM_WEBHOOK_SECRET to 32–256 URL-safe characters.');
  }

  async function api(method, data = {}) {
    let response, body;
    try {
      response = await fetcher(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
        signal: AbortSignal.timeout(12000), redirect: 'error',
      });
      body = await response.json();
    } catch {
      throw new Error(`Telegram ${method} could not be reached or returned an unreadable response.`);
    }
    if (!response.ok || body?.ok !== true) {
      throw new Error(`Telegram ${method} failed (HTTP ${response.status}). Check the bot token, rate limits and bot configuration.`);
    }
    return body.result;
  }

  async function info() {
    const value = await api('getWebhookInfo');
    if (typeof value?.url !== 'string' || !Number.isSafeInteger(value.pending_update_count) ||
        value.pending_update_count < 0) throw new Error('Telegram returned invalid webhook information.');
    return value;
  }

  const current = await info();
  if (command === 'info') return report(current, expected, write);
  if (command === 'set') {
    if (current.url && current.url !== expected && flag !== '--replace') {
      throw new Error('This bot already sends updates to another URL. Verify the bot and destination, then use --replace to move it.');
    }
    const result = await api('setWebhook', {
      url: expected, secret_token: secret, allowed_updates: ['message'], max_connections: 1,
      drop_pending_updates: false,
    });
    if (result !== true) throw new Error('Telegram did not confirm webhook registration.');
    return report(await info(), expected, write);
  }

  if (current.url) throw new Error('Owner discovery needs a bot without an active webhook. Use a fresh bot or your previously verified numeric ID.');
  const phrase = '/jarvis_id_' + challenge();
  write(`In a private chat with your bot, send this exact command within 90 seconds: ${phrase}`);
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    // Omitting offset leaves queued updates intact for the owner. The setup command is never sent to an AI.
    const updates = await api('getUpdates', { timeout: 2, limit: 100, allowed_updates: ['message'] });
    if (!Array.isArray(updates)) throw new Error('Telegram returned invalid updates.');
    for (const { message } of updates) {
      const id = message?.from?.id;
      if (message?.text === phrase && message.chat?.type === 'private' && message.chat.id === id &&
          message.from.is_bot === false && Number.isSafeInteger(id) && id > 0) {
        write(`Your Telegram owner ID: ${id}`);
        return 0;
      }
    }
    await wait(2000);
  }
  throw new Error('No matching private message arrived. Check the bot username, then rerun owner-id for a fresh challenge.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await runTelegram(process.argv.slice(2), process.env);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
