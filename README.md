# JARVIS Lite

**V1.1 development preview** · The existing restricted RC5.2 Worker remains separate. Browser access defaults to off. The local reference client uses a disposable SQLite database, synthetic identity and blocked provider traffic. [API and identity setup](docs/WEB.md) · [Antigravity brief](docs/PLATFORM.md) · [Test evidence](docs/TESTING.md)

With Node 24.19, run `npm ci` and `npm run dev:web`. Open the printed loopback URL in a private window, request local sign-in and approve it in the terminal. Try “Calculate 128 divided by 4” or create a synthetic task. Stop with Ctrl+C. Do not enter private records.

JARVIS Lite is a self-hosted Telegram assistant built with TypeScript, Cloudflare Workers and D1. In a private chat, an allowlisted owner can save notes, plan tasks around a deadline and research a public question with sources. The Worker handles incoming messages independently of the owner's laptop.

**Latest published prerelease** — [v0.6.0-rc.1](https://github.com/PhantomCipher13/jarvis-lite/tree/v0.6.0-rc.1). Its local verification covered 147 automated tests, 18 offline routing cases, strict TypeScript and a bundled Worker/D1 smoke test. GitHub Actions also passed on the tagged commit. Live integrations require the deployer's own accounts and consent. [MIT license](LICENSE) · [Test coverage](docs/TESTING.md) · [Hosted CI](https://github.com/PhantomCipher13/jarvis-lite/actions?query=branch%3Av0.6.0-rc.1)

| Try in a private chat | What to expect |
| --- | --- |
| `/remember goal Finish the portfolio by Friday` | Saves a D1 record and returns its ID. Use `/details ID` to inspect its sharing policy. |
| `/task add Draft outline`, then `Plan my day for 3 hours` | Creates a task and fits work into the available time. [Executive commands](docs/V030_RC1.md) |
| `/research site:developers.cloudflare.com D1 limits` | Sends a public query to Tavily and checks citations against retrieved sources. |
| `/providers` or `/usage` | Shows inference configuration or local usage reservations. [Provider setup](docs/provider.md) |

Optional features include scheduled reminders, voice input and replies, read-only Calendar availability and a second inference provider for eligible public questions. See the setup and consent requirements before enabling them. [Scheduling](docs/PROACTIVE.md) · [Voice and Calendar](docs/VOICE_CALENDAR.md)

## Try it locally

Use Node.js 24.12 or newer in the 24.x series and npm. For the verified release, start with a clean checkout.

```sh
git clone --branch v0.6.0-rc.1 https://github.com/PhantomCipher13/jarvis-lite.git
cd jarvis-lite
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

Ordinary questions and decision requests go to Google. A search sends its query to Tavily. Saving, listing, finding, viewing, editing and deleting items use D1 and Telegram. Use `/ask` when you explicitly want to send one saved item to Google. The webhook requires an allowlisted sender in a private chat. Voice notes have a separate opt-in processing path. Obvious credential formats are blocked, but free-form confidential text cannot be detected reliably.

Chat history starts off. With `/context on`, ordinary questions and `/decide` requests can share up to six recent question/answer pairs with Gemini. Each side is trimmed to 2,000 characters and each pair expires after the owner-selected retention period (one to seven days). Research, local commands and answers using saved memory are excluded from that history. For automatic memory use, grant an individual record with `/share ID gemini`. The daily D1 cleanup runs at 03:17 UTC. Telegram, recovery backups and external providers have separate retention policies. [Security and retention](docs/SECURITY.md)

Google's Gemini API terms cover eligible professional or business developer use by adults. Unpaid input and output may be used to improve Google's products and reviewed by people. Use public, non-confidential development questions with the free provider. Account and region eligibility also matter. A different inference adapter is the extension point for use cases that require different terms. [Gemini API terms](https://aistudio.google.com/docs/terms)

₹0/month is a deployment target for light use within eligible free plans. Keep Cloudflare on Workers Free, use an unbilled eligible Gemini project and leave Tavily pay-as-you-go disabled. Inference uses bounded attempts and provider-specific accounting. The optional secondary route requires operator configuration and owner consent for eligible public questions. The local cap is 12 admitted messages per minute and 90 per UTC day per owner, including commands. Actual provider usage and account-wide quotas live in the provider dashboards. [Provider setup and quotas](docs/provider.md) · [Cloudflare and Telegram limits](docs/feasibility.md)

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

- [Worker entry point](src/index.ts) validates requests and coordinates each update. [Shared command router](src/core/commands.ts) determine which operations the user requested. Model output is sent as plain text and has no authority to run commands.
- The orchestrator chooses a workflow, adds a small selection of relevant guidance and authorized records, and budgets any classification or critical review. The same inference and search interfaces can serve future deployments with different execution environments. [Architecture and configuration](docs/ARCHITECTURE.md)
- [D1 repository](src/memory/repository.ts) scopes records by numeric sender ID. A transaction records the reply together with memory or history changes. A lease serializes overlapping work for the same owner.
- The Worker acknowledges a handled update after sending the reply and recording delivery progress. Telegram can retry a non-successful delivery. Retried updates reuse staged replies, skip confirmed chunks and avoid reapplying saved changes. Successful sends discard the staged text. Unsent replies expire after one day and recent delivery IDs are retained for eight days.
- An interrupted external attempt can leave its outcome unknown. Inspect the recovery message before authorizing more work. A crash after Telegram accepts a chunk but before its checkpoint reaches D1 can repeat that chunk. Telegram's Bot API offers no idempotency key for `sendMessage`.

## Roadmap

The [roadmap](docs/ROADMAP.md) records the December target, proposed gates and deferred work. See [handover](docs/HANDOVER.md) before changing an existing instance.

For an existing instance, verify the bound database, pending migrations and recovery bookmark before an authorized upgrade. [Deployment](docs/deployment.md) · [Changelog](CHANGELOG.md) · [Framework review](docs/framework-review.md) · [Evaluation](evaluation/README.md) · [MIT license](LICENSE) · [Contributing](CONTRIBUTING.md)
