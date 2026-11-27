# Feasibility and upstream review

Checked on 24 November 2026 against the official service documentation and OpenJarvis's `main` branch. These published allowances describe eligible accounts. Actual account limits and a working deployed bot require verification in the owner's accounts.

## Can Lite run while the owner's laptop is off?

Yes. Telegram delivers an HTTPS update to a Cloudflare Worker. The Worker reads D1, calls the configured provider if needed, and sends the reply through the Bot API. The phone runs the Telegram client. Wrangler and Node.js are needed on a development machine only for setup and maintenance. Cloudflare executes the deployed module in `workerd`. [Workers runtime](https://developers.cloudflare.com/workers/reference/how-workers-works/) · [Wrangler installation](https://developers.cloudflare.com/workers/wrangler/install-and-update/) · [Telegram webhooks](https://core.telegram.org/bots/api#setwebhook)

| Service | Published free allowance | Operational consequence |
| --- | --- | --- |
| Cloudflare Workers Free | 100,000 requests/day, 10 ms CPU per HTTP request, 128 MB memory, 50 subrequests/invocation | Provider network waits are excluded from CPU time. Large request bodies and heavy parsing still consume CPU. Other Workers on the account also consume its daily allowance. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) |
| Cloudflare D1 Free | 5 million rows read and 100,000 rows written per day, 500 MB per database, 5 GB/account, 10 databases/account | Indexes can increase writes. Table scans can consume many reads per message. Daily quotas reset at 00:00 UTC. Hitting a daily quota can stop the bot until reset. Use D1 dashboard row metrics to check actual consumption. [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
| Telegram Bot API | Ordinary bot messages are free. Telegram advises roughly one message per second in a single chat. | Keep replies concise. The API can return 429 and a retry interval. Its sendMessage text limit is 4,096 characters. [Bot FAQ](https://core.telegram.org/bots/faq#my-bot-is-hitting-limits-how-do-i-avoid-this) · [sendMessage](https://core.telegram.org/bots/api#sendmessage) |

Lite uses one Cron Trigger for daily D1 retention cleanup. Workers Free allows five triggers per account. The cleanup performs database work only. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

₹0/month is achievable for light usage on eligible free plans. An exhausted AI allowance can interrupt chat even when Workers and D1 have plenty of capacity. Google's Gemini API terms limit eligible uses to professional or business development. Keep Cloudflare on its Free plan and check provider-level eligibility and spending settings independently. [Provider terms and quotas](provider.md)

## Telegram delivery and data handling

Register the production HTTPS endpoint with a random `secret_token`, limit `allowed_updates` to `message`, and choose `max_connections=1` for a personal bot. The secret authenticates the configured webhook. Check the actual sender's numeric ID and private chat separately. Telegram retries non-2xx responses for a limited time and holds pending updates up to 24 hours. Repeated delivery of one `update_id` must be handled in persistent storage. The setup helper reads `pending_update_count` and `last_error_date` from `getWebhookInfo` so you can see whether delivery is recovering. [Webhook settings](https://core.telegram.org/bots/api#setwebhook) · [Incoming updates](https://core.telegram.org/bots/api#getting-updates) · [Webhook diagnostics](https://core.telegram.org/bots/api#getwebhookinfo)

Telegram processes bot messages as a service provider. Owner authentication controls who can use the bot. The hosting account controls the D1 database and Worker secrets. Deleting a D1 record does not erase the Telegram chat or prior provider requests. D1 Free also offers seven days of point-in-time recovery. [Telegram privacy policy](https://telegram.org/privacy) · [D1 recovery limits](https://developers.cloudflare.com/d1/platform/limits/) · [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

## OpenJarvis reuse decision

Build Lite independently. OpenJarvis targets personal devices and maintained host processes. The following findings come from its source and package manifest.

| Area | What upstream implements |
| --- | --- |
| License | Apache License 2.0. A future redistribution of upstream code would need to meet section 4, including retaining applicable notices, distributing the license and marking modified files. [Upstream license](https://github.com/open-jarvis/OpenJarvis/blob/main/LICENSE) |
| Runtime | The Python package specifies versions 3.11 through 3.13. Installers can configure Ollama, a local model and a Rust extension. Python dependencies include process utilities, network clients and a Telegram library. [Package manifest](https://github.com/open-jarvis/OpenJarvis/blob/main/pyproject.toml) · [Installation and platforms](https://github.com/open-jarvis/OpenJarvis#installation) |
| Agents | Registered agents share an inference interface. The simple agent calls the model once. Other built-ins support multi-turn tool use, and presets support scheduled or continuous operation. [Simple agent implementation](https://github.com/open-jarvis/OpenJarvis/blob/main/src/openjarvis/agents/simple.py) · [Built-in agents](https://github.com/open-jarvis/OpenJarvis#built-in-agents) |
| Memory | The default searchable backend opens a local SQLite file, registers itself as a memory backend, and uses FTS5. Optional backends add dependencies such as FAISS or ColBERT. [SQLite implementation](https://github.com/open-jarvis/OpenJarvis/blob/main/src/openjarvis/tools/storage/sqlite.py) · [Optional backends](https://github.com/open-jarvis/OpenJarvis/blob/main/pyproject.toml) |
| Telegram | The upstream Telegram channel starts its receive loop on a thread using long polling. Its dependency and process lifecycle are tied to a Python host. [Telegram channel implementation](https://github.com/open-jarvis/OpenJarvis/blob/main/src/openjarvis/channels/telegram.py) |
| Scheduling | A background poller runs due tasks on cron expressions, intervals or one-off schedules. A SQLite store persists schedules and run logs. [Scheduler](https://github.com/open-jarvis/OpenJarvis/blob/main/src/openjarvis/scheduler/scheduler.py) · [Task store](https://github.com/open-jarvis/OpenJarvis/blob/main/src/openjarvis/scheduler/store.py) |

The reusable ideas are a narrow inference boundary, independent memory storage and a dedicated messaging adapter. Upstream Python modules, local SQLite paths, model processes and daemon threads are a poor fit for this request-driven TypeScript Worker. Lite implements these boundaries directly using HTTPS and a D1 binding. No OpenJarvis source was vendored. A later version could evaluate an independently hosted coding worker with its own credentials, jobs and approvals.
