# Deploy your private Telegram bot

## Upgrading the existing V1 candidate instance

Use the private staging and recovery procedure for the existing Worker, Telegram bot and D1 database. If Wrangler reports an expired login, use `wrangler login` and repeat the account-scoped preflight. If health succeeds but personalized replies fail, check the running version, field, record permission, trace and URL-validation outcome in the private owner chat. Never share the raw transcript or automatically change grants. The instructions below also cover initial setup for a new, independent installation. [Upgrade sequence and troubleshooting](V1_RC1.md) · [Command reference](TELEGRAM.md)

You need a Cloudflare account on Workers Free, a Telegram account, a new bot from BotFather, and a Gemini API key for an eligible free-tier project. Live research also needs your own Tavily key. Review Gemini's age, professional-use and region requirements, and keep personal or confidential material out of free-provider inputs. Node.js 24.12 or a newer 24.x release and npm are required on the setup machine. Each deployment gets its own bot, Worker, D1 database and keys. [Provider eligibility and key setup](provider.md) · [BotFather tutorial](https://core.telegram.org/bots/tutorial) · [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/) · [Service feasibility](feasibility.md)

## 1. Prepare the checkout

From the directory containing `package.json`, install the locked project tools and verify the source. The tests use simulated external responses and a local SQLite database.

```sh
npm ci
npm run typecheck
npm test
npm run db:local
npm run test:runtime
```

Create `.dev.vars` by copying `.env.example`. In PowerShell, use `Copy-Item .env.example .dev.vars`. On macOS or Linux, use `cp .env.example .dev.vars`. Keep this ignored file private. Use a text editor to enter values. Any already-exported variables with the same names take precedence when Node loads `.dev.vars`.

### Upgrade an existing v0.1 instance

Reuse its Worker name, D1 UUID, bot token, webhook secret and allowlist. Verify your production D1 binding and available recovery point in Cloudflare before migrating. Run the local commands above on the v0.2 checkout. In your intended remote account, run `npx wrangler d1 migrations list DB --remote`, then `npm run db:remote`. Confirm the pending changes were applied before `npm run deploy`. D1 tracks previously applied migrations. The release adds memory metadata, usage reservations and the optional research cache. Legacy memory IDs and text carry forward, and automatic model sharing starts off for those records. An existing webhook at the same Worker URL continues to use its registered secret. Use the `info` check in step 4 to verify it. [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)

Schedule the migration and deployment together while the bot is idle. The v0.1 Worker writes the old record shape and cannot enforce v0.2 restrictions. If the upgrade fails, keep the bot offline while repairing the v0.2 deployment or recovering a matching code and database version. Restoring an earlier D1 recovery point can discard newer writes.

Configure limits in the Worker's non-secret `vars` before publishing. Keep `RESEARCH_CACHE_SECONDS` at `"0"` for the default no-cache setting. A value such as `"900"` authorizes up to 15 minutes of cache reuse for each owner. The default `MAX_SEARCHES_PER_DAY` is 10 per owner, `MAX_MODEL_CALLS_PER_DAY` is 40 and `MAX_OUTPUT_TOKENS_PER_DAY` is 24,000. Use string values for overrides and `/usage` to see reservations. The configured daily maintenance trigger runs at 03:17 UTC to purge expired cache rows and perform local retention work. [Research privacy and costs](research.md)

## 2. Get your bot token and numeric ID

1. In Telegram, open the official **@BotFather**, run `/newbot`, and follow its instructions. Copy the token into `TELEGRAM_BOT_TOKEN` in `.dev.vars`. Open a private chat with your new bot and tap **Start**.
2. Run the following command *before registering a webhook*. In your private bot chat, send the unique command it prints. The helper prints the numeric ID of the human sender who supplied that challenge. It leaves pending messages in Telegram's queue. The setup command can receive an “Unknown command” reply when you register the webhook.

   ```sh
   node --env-file=.dev.vars scripts/telegram.mjs owner-id
   ```

3. Set `TELEGRAM_OWNER_IDS` in `.dev.vars` to that one numeric ID. Multiple comma-separated numeric IDs grant each listed user access to their own stored items and share the provider allowance. Use only your own ID for a personal bot.
4. Generate a webhook secret on your own machine with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Copy the resulting value into `TELEGRAM_WEBHOOK_SECRET`. Treat the terminal output and clipboard as sensitive. The Worker and Telegram must have the same value.
5. Set `GEMINI_API_KEY` to the key for your selected Gemini project. The model is configurable in `wrangler.jsonc`. The source default is `gemini-3.5-flash-lite`. If enabling research, set `TAVILY_API_KEY` to the Tavily free-plan key. Leave paid billing and overage options disabled for the ₹0 target.

For local development, `npm run dev` starts Wrangler against local D1. Open `http://localhost:8787/health` to check that it responds. Stop it with Ctrl+C. A local server needs no production webhook. Use the test suite to exercise Telegram requests locally.

## 3. Bind remote D1 and publish

Sign in to the intended Cloudflare account, confirm the account identity, and create a database.

```sh
npx wrangler login
npx wrangler whoami
npx wrangler d1 create jarvis-lite
```

In `wrangler.jsonc`, replace the all-zero `database_id` with the returned UUID. Keep one binding named `DB`, the database name `jarvis-lite`, and `migrations_dir` set to `migrations`. If Wrangler offers to add another binding, keep the existing binding and edit its UUID. If any name already exists in your account, identify its owner and purpose before using it. Choose a unique Worker or database name if you need a separate instance. Set the Worker `name` and D1 `database_name` to the names you chose.

```sh
npm run db:remote
npx wrangler d1 migrations list DB --remote
npm run deploy
```

Save the HTTPS origin that Wrangler prints. This first publish creates the Worker so its secrets can be installed. The bot has no registered webhook yet. Put each secret into the deployed Worker using Wrangler's private prompts. Paste the corresponding value from `.dev.vars` at each prompt.

```sh
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put TELEGRAM_OWNER_IDS
npx wrangler secret put GEMINI_API_KEY
```

To enable live research, also run `npx wrangler secret put TAVILY_API_KEY`. Use `npx wrangler secret list` to check the names installed. Local changes to `.dev.vars` do not update the deployed secrets. [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) · [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)

## 4. Register the HTTPS webhook

Open the deployed origin plus `/health` in a browser and check that it responds successfully. Replace the example hostname in both commands with your Worker's real hostname. The helper sends the local webhook secret to Telegram, asks for message updates, limits concurrent webhook connections to one, preserves queued updates, and checks the registered URL.

```sh
node --env-file=.dev.vars scripts/telegram.mjs set https://your-worker.your-subdomain.workers.dev/telegram
node --env-file=.dev.vars scripts/telegram.mjs info https://your-worker.your-subdomain.workers.dev/telegram
```

The expected output includes `Webhook URL matches.` The helper also reports pending updates and the timestamp of the most recent delivery error, when available. For an intentional transfer of an existing bot to a different Worker, check both destinations and add `--replace` to the `set` command. [Telegram setWebhook](https://core.telegram.org/bots/api#setwebhook) · [Telegram getWebhookInfo](https://core.telegram.org/bots/api#getwebhookinfo)

## 5. Verify on Android

Use synthetic, public test text. Record the date, actual Worker URL, model, and outcome of each check privately. A healthy URL and a successful registration alone establish only that the endpoints respond.

| Check | From Telegram on your phone | Expected result |
| --- | --- | --- |
| Owner access and D1 | Send `/status` | You receive status and scoped usage counts. |
| Conversation | Ask “Give one example of a database index.” | Gemini returns an answer. A provider error leaves this check pending. |
| Decision support | Send `/decide I have six hours for a portfolio site. Compare a static page with a CMS and suggest a first step.` | An answer weighs options against the time constraint and recommends a next action. |
| Memory and independence | Send `/remember project Sample campus website`, record the returned ID, turn the setup laptop off, and send `/projects` | The item appears and the bot continues replying. |
| Edit and delete | Substitute that ID for `<id>` in `/edit <id> Sample event website`, then `/view <id>`, `/forget <id>`, and `/view <id>` again | The updated text appears before deletion. Afterwards the item cannot be found. |
| Research | Send `/research site:developers.cloudflare.com What is Cloudflare D1?` | With Tavily enabled, open the returned source links and compare the snippets with the pages. With no key, the bot reports that search is unavailable. |
| Owner isolation | From a second account you control outside the allowlist, send `/memories` in a private chat | No reply or memory is returned. If you have no second account, record this as locally tested only. |

Re-run the `info` command when your setup machine is available. The pending count should fall as messages are processed. An earlier error date may remain after successful delivery.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Owner discovery returns no match | The bot must be the one created with your token. Use a private chat, a fresh challenge and a fresh bot. Telegram polling and an active webhook are mutually exclusive. |
| The webhook matches but no one receives replies | Check the `/telegram` path, webhook secret equality, the numeric allowlist, the remote D1 UUID, and applied remote migrations. Public liveness at `/health` doesn't test these dependencies. |
| Recent webhook errors or rising pending count | Check Cloudflare invocation errors and D1 row usage first. A webhook auth error often means the secret was changed on just one side. Repeat `set` after updating the deployed secret. Telegram's retry period is finite. |
| Memory works and chat reports an error | Check the Gemini project, region, model availability, daily and per-minute allowances. `/status` reports local admissions. The provider dashboard reports its actual quota. |
| Research is unavailable or empty | Check the Tavily key, plan and quota. Try a narrower public query or a more relevant official domain. |
| The bot reports a usage limit | Wait for the per-minute window or the next UTC day for the daily local limit. Other users and apps can also consume account-level provider quotas. |
| Local and remote memory differ | `db:local` initializes the local emulator. `db:remote` applies migrations to the bound Cloudflare database. Each stores its own data. |

## Security checklist

- [ ] Use your own private bot, provider keys, database and allowlisted numeric ID. Keep the production webhook on your verified HTTPS hostname.
- [ ] Keep keys, Telegram IDs, local D1 files and `.dev.vars` out of commits, logs and screenshots. Review staged files before publishing.
- [ ] On rotation, update the deployed Worker secret. For a webhook secret, also update `.dev.vars` and rerun `set` to sync Telegram. Revoke exposed bot tokens with BotFather and rotate provider keys at the issuer.
- [ ] Use public, non-confidential inputs with free AI and search services. Keep recent context off unless you accept its storage and transmission. Use `/ask` for one-off sharing, `/share ID gemini` for approved automatic attachment, and `/restrict ID` to block both. Research uses the public query alone.
- [ ] Check Cloudflare, Gemini and Tavily account usage after the smoke test. Keep pay-as-you-go options disabled for the free-tier target.
- [ ] Use `/forget` for saved items and `/context off` for retained conversation context. Telegram chat copies, provider records and Cloudflare recovery windows have their own retention rules.
