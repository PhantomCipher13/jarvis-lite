# JARVIS Lite 0.6.0 RC1

Gemini remains the default. The candidate adds opt-in public inference fallback, health-aware routing, local arithmetic and provider-specific accounting. [Model setup, permissions and release evidence](docs/provider.md)

The v0.5.0 baseline added opt-in Telegram speech and read-only primary Calendar availability. Both integrations require private setup and owner consent. [Setup, test evidence and rollback](docs/VOICE_CALENDAR.md)

The v0.4.0 development branch adds opt-in reminders, executive reviews and bounded scheduled public research. [Proactive commands and verification](docs/PROACTIVE.md)

JARVIS Lite is a private Telegram assistant for development questions, decisions, project planning and lightweight web research. Each deployer supplies their own bot, Cloudflare Worker, D1 database and provider keys. After deployment you can use it from an Android phone with the setup computer switched off.

Talk to it naturally. “Which project should I prioritize before exams?” selects an advisory workflow. “What are the current D1 limits?” selects public research. “Remember my goal is to ship a portfolio” saves a local goal and returns its ID. You decide which memories may inform future answers.

**Executive baseline.** 0.3.0 RC1 adds permission-scoped owner profiles, bounded jobs and local executive planning. [Commands, verification and operational limits](docs/V030_RC1.md)

**Previous release status.** RC2 passed 87 tests and the local Worker smoke check. Actual replies from six synthetic scenarios are ready for independent review. The last confirmed production release was 0.2.0. [RC2 results](docs/RC2_REPORT.md) · [RC1 results](docs/PHASE1_REPORT.md)

## Try it locally

Use Node.js 24.12 or newer in the 24.x series and npm. From this directory:

```sh
npm ci
npm test
npm run evaluate
npm run typecheck
npm run db:local
npm run test:runtime
npm run dev
```

Open `http://localhost:8787/health` for local liveness. The automated tests run without Telegram or provider credentials. The [deployment guide](docs/deployment.md) covers BotFather, finding your numeric owner ID, creating D1, configuring secrets, registering the webhook and verifying the bot from your phone.

## Using the bot

| In Telegram | What happens |
| --- | --- |
| `/start` or `/help` | Shows the commands and explains where your messages go. |
| `How should I structure a portfolio site?` | Sends a question to Gemini. Add your constraints for a more specific answer. |
| `/decide I have six hours. Build the landing page or add analytics?` | Compares options, assumptions and trade-offs and suggests a next action. |
| `/research site:developers.cloudflare.com D1 row read limits` | Retrieves relevant passages from a specified publisher. You can also search across sites. The reply includes source titles, URLs, retrieval date and available source dates. |
| `/remember goal Ship a portfolio by Friday` | Saves a local item. Use goal, priority, constraint, obligation, task, project, preference, decision, note, summary, reference, idea, feedback or lesson. |
| `/memories`, `/projects 2`, `/find portfolio`, `/view 17` | Browses, searches or reads your items in D1. IDs in these examples are illustrative. |
| `/edit 17 Ship a portfolio by Sunday`, `/forget 17` | Updates or deletes one saved item. |
| `/ask 17 What is a reasonable first milestone?` | Sends just that saved item and question to Gemini. |
| `/context on`, `/clear`, `/context off` | Enables short conversation history, clears it, or disables and clears it. |
| `/capabilities`, `/trace <question>` | Shows supported features and limits or adds an execution summary to an answer. |
| `/plan <request>`, `/continue` | Authorizes retaining unfinished task text for up to 24 hours and resumes remaining sections. |
| `/status` | Shows configured providers, saved-item count, context setting and local usage. |
| `/share 17 gemini`, `/unshare 17`, `/restrict 17` | Authorizes relevant automatic attachment, revokes the grant, or blocks one-off and automatic attachment. Editing the text revokes the grant. |
| `/idea Explore a campus marketplace`, `/ideas` | Parks an idea and lets you revisit it without making it an active priority. |
| `/journal Choose a launch audience`, `/journalset 18 choice Campus clubs`, `/feedback 18 lesson Start with interviews` | Opens a journal, records a decision field and saves independently shareable feedback. Use the ID returned by the bot. |
| `/maintenance`, `/done 19`, `/archive 20`, `/restore 20` | Reviews possible duplicates, conflicts and old records. Completed or archived records can be restored. |
| `/memoryhelp`, `/details 17`, `/usage`, `/clearcache` | Lists memory controls, inspects a record's policy, shows provider reservations or clears cached research. |

## Privacy and cost

Ordinary questions and decision requests go to Google. A search sends its query to Tavily. Saving, listing, finding, viewing, editing and deleting items use D1 and Telegram. Use `/ask` when you explicitly want to send one saved item to Google. Attachments, group chats and unlisted senders are ignored. Obvious credential formats are blocked, but free-form confidential text cannot be detected reliably.

Chat history starts off. With `/context on`, ordinary questions and `/decide` requests can share up to six recent question/answer pairs with Gemini. Each side is trimmed to 2,000 characters and each pair expires after the owner-selected retention period (one to seven days). Research, local commands and answers using saved memory are excluded from that history. For automatic memory use, grant an individual record with `/share ID gemini`. The daily D1 cleanup runs at 03:17 UTC. Telegram, recovery backups and external providers have separate retention policies. [Security and retention](docs/SECURITY.md)

Google's Gemini API terms cover eligible professional or business developer use by adults. Unpaid input and output may be used to improve Google's products and reviewed by people. Use public, non-confidential development questions with the free provider. Account and region eligibility also matter. A different inference adapter is the extension point for use cases that require different terms. [Gemini API terms](https://aistudio.google.com/docs/terms)

₹0/month is a deployment target for light use within eligible free plans. Keep Cloudflare on Workers Free, use an unbilled eligible Gemini project and leave Tavily pay-as-you-go disabled. Lite selects one configured endpoint per operation and reports quota or access errors. The local cap is 12 admitted messages per minute and 90 per UTC day per owner, including commands. Actual provider usage and account-wide quotas live in the provider dashboards. [Provider setup and quotas](docs/provider.md) · [Cloudflare and Telegram limits](docs/feasibility.md)

## Architecture and reliability

```text
Telegram private chat
    │ authenticated HTTPS webhook
    ▼
Cloudflare Worker ── owner-scoped D1 memory, context and delivery state
    ├── conversation or decision → AIProvider → Gemini
    ├── current public facts     → ResearchProvider → Tavily
    └── staged reply             → Telegram Bot API
```

- [Worker entry point](src/index.ts) validates requests and coordinates each update. [Telegram commands](src/telegram/commands.ts) determine which operations the user requested. Model output is sent as plain text and has no authority to run commands.
- The orchestrator chooses a workflow, adds a small selection of relevant guidance and authorized records, and budgets any classification or critical review. The same inference and search interfaces can serve future deployments with different execution environments. [Architecture and configuration](docs/ARCHITECTURE.md)
- [D1 repository](src/memory/repository.ts) scopes records by numeric sender ID. A transaction records the reply together with memory or history changes. A lease serializes overlapping work for the same owner.
- The Worker acknowledges a handled update after sending the reply and recording delivery progress. Telegram can retry a non-successful delivery. Retried updates reuse staged replies, skip confirmed chunks and avoid reapplying saved changes. Successful sends discard the staged text. Unsent replies expire after one day and recent delivery IDs are retained for eight days.
- A crash before a model result is staged can repeat a model request. A crash after Telegram accepts a chunk but before its checkpoint reaches D1 can repeat that chunk. Telegram's Bot API offers no idempotency key for `sendMessage`.

## Roadmap

The [roadmap](docs/ROADMAP.md) records the December target, proposed gates and deferred work. See [handover](docs/HANDOVER.md) before changing an existing instance.

For an existing instance, keep the D1 binding and apply the numbered migrations before publishing the v0.2 Worker. Setup, release changes, framework selection and the answer-quality evaluation procedure are documented separately. [Deployment](docs/deployment.md) · [Changelog](CHANGELOG.md) · [Framework review](docs/framework-review.md) · [Evaluation](evaluation/README.md) · [MIT license](LICENSE) · [Contributing](CONTRIBUTING.md)
