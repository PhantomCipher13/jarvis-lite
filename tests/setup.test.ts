import assert from 'node:assert/strict';
import test from 'node:test';
import { runTelegram } from '../scripts/telegram.mjs';

const env = {
  TELEGRAM_BOT_TOKEN: '1:' + 'x'.repeat(25),
  TELEGRAM_WEBHOOK_SECRET: 'z'.repeat(32),
};
const url = 'https://jarvis.example.org/telegram';
const noWebhook = { url: '', pending_update_count: 0 };

function harness(results: unknown[]) {
  const calls: { method: string; body: Record<string, unknown> }[] = [];
  const output: string[] = [];
  const options = {
    write: (line: string) => output.push(line),
    challenge: () => 'test_nonce',
    fetcher: async (address: string, init: RequestInit) => {
      const method = new URL(address).pathname.split('/').at(-1)!;
      calls.push({ method, body: JSON.parse(String(init.body)) });
      assert.ok(results.length, 'unexpected API request');
      return Response.json({ ok: true, result: results.shift() });
    },
  };
  return { options, calls, output };
}

test('owner discovery matches only the private human sender with the random challenge', async () => {
  const makeMessage = (id: number, text: string, type: string, isBot = false) =>
    ({ message: { from: { id, is_bot: isBot }, chat: { id, type }, text } });
  const phrase = '/jarvis_id_test_nonce';
  const { options, calls, output } = harness([noWebhook, [
    makeMessage(11, 'private history', 'private'), makeMessage(22, phrase, 'group'),
    makeMessage(33, phrase, 'private', true), makeMessage(44, phrase, 'private'),
  ]]);
  assert.equal(await runTelegram(['owner-id'], env, options), 0);
  assert.equal(output.at(-1), 'Your Telegram owner ID: 44');
  assert.ok(!output.join().includes('private history'));
  assert.ok(!('offset' in calls[1].body));
});

test('registration authenticates the webhook, preserves pending updates and verifies the final URL', async () => {
  const { options, calls, output } = harness([noWebhook, true, { url, pending_update_count: 2 }]);
  assert.equal(await runTelegram(['set', url], env, options), 0);
  assert.deepEqual(calls.map(call => call.method), ['getWebhookInfo', 'setWebhook', 'getWebhookInfo']);
  assert.deepEqual(calls[1].body, {
    url, secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message'],
    max_connections: 1, drop_pending_updates: false,
  });
  assert.ok(output.includes('Pending updates: 2'));
  assert.ok(!output.join().includes(env.TELEGRAM_WEBHOOK_SECRET));
});

test('existing webhook is preserved during discovery or unconfirmed reassignment', async () => {
  for (const args of [['owner-id'], ['set', url]]) {
    const { options, calls } = harness([{ url: 'https://other.example.org/telegram', pending_update_count: 1 }]);
    await assert.rejects(runTelegram(args, env, options), /active webhook|already sends/);
    assert.deepEqual(calls.map(call => call.method), ['getWebhookInfo']);
  }
});

test('diagnostics report mismatch, backlog and error date without printing server-supplied messages', async () => {
  const { options, output } = harness([{ ...noWebhook, pending_update_count: 7,
    last_error_date: 86_400, last_error_message: 'private endpoint with a secret' }]);
  assert.equal(await runTelegram(['info', url], env, options), 1);
  assert.match(output.join(), /Pending updates: 7/);
  assert.match(output.join(), /1970-01-02/);
  assert.ok(!output.join().includes('private endpoint'));
});

test('malformed endpoints are rejected before contacting Telegram', async () => {
  const { options, calls } = harness([]);
  for (const bad of [url.replace('https:', 'http:'), url + '?token=hidden', url + '#a', url + '/other']) {
    await assert.rejects(runTelegram(['set', bad], env, options), /HTTPS Worker URL/);
  }
  assert.equal(calls.length, 0);
});
