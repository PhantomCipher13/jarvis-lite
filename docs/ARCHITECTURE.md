# Architecture and module contracts

## V1.1 development branch

The existing Worker remains the deployable unit. In RC5.2 the Telegram handler built inference, research, history and provider services inside the send loop. Each V1.1 adapter authenticates, obtains an owner lease and passes a typed request to `src/core/execute.ts`. It returns text, optional changes and an optional speech summary. The command router, natural memory parser and memory commands moved to `src/core/`. Telegram owns payload parsing, voice intake, reply references, numbered formatting, sending and cursor recovery. Schedules keep their separate occurrence fence.

`src/web/access.ts` maps a verified Access user to one existing owner. `src/web/input.ts` validates requests. `src/web/api.ts` exposes private views, delegates task mutations and text execution, and commits with the web lease. Read projections of memory, tasks, planning and history are local. They never become implicit model context. Browser clients use an at-most-once response, trading automatic delivery recovery for no extra copy of personal answers. See [authorization and storage](WEB.md).

The shared router still understands slash syntax. This keeps parity with the existing deterministic logic. New adapters must supply their own verified principal and a disjoint replay namespace, and explicitly restrict available operations. A future PWA uses the same authenticated browser origin. No arbitrary third-party API access, background sync, OAuth client grants or native authentication are implemented. See the [integration brief](PLATFORM.md).

The repository owns atomic writes, context opt-in, retention and record grants. The same lease binds executive actions, provider accounting and evidence cache lookups. A channel can render an answer differently without acquiring new provider permissions. Keep HTTP identity and message transport outside these services. This preserves a single owner namespace and avoids a second database or proxying web messages through Telegram.

RC5.2 keeps voice admission in `src/telegram/messages.ts` and `voiceNote`. The existing `transcribe` operation checks consent and reserves once, verifies metadata, reads bounded bytes and checks Ogg and Opus before requesting speech recognition. `voiceFailure` converts a known stage into a fixed owner-facing code. No new services, persistent fields or messages.

The [restricted RC5.2 configuration](HANDOVER.md) uses the existing Worker, D1 schema 0018 and Telegram webhook. Speech requires both the Worker switch and owner consent. Consult the handover for the current acceptance state. Earlier release configurations below are historical.

RC5.1 keeps the public voice decision in `src/index.ts`. A recognized prefix with no alphanumeric question or a slash command produces a local clarification. An eligible question enters `src/voice/public.ts` without history or records. A missing or mistranscribed prefix can still follow normal speech routing. The audio itself goes to transcription after consent. Use synthetic, non-confidential voice input only.

For the current private configuration see [handover](HANDOVER.md). Fallback and dispatch have separate server and owner gates. English speech is disabled. The local correction keeps recognized public voice prefixes out of ordinary chat after transcription, including a period inserted by speech recognition. It reuses the standalone public answer path and the existing staged reply. No schema, model, grant, history or budget change.

The [restricted RC5 deployment](HANDOVER.md) uses the existing Telegram webhook, Worker and D1 schema 0018. The owner gate precedes admission. Delivery staging commits authorized writes before sending, checkpoints each part and clears reply text on completion. Only daily cleanup runs automatically. The Day 3 files are independent of the deployed runtime.

The Day 3 changes only extend local measurements and simulated integration coverage. The Worker keeps the existing provider registry. No device route or local data grant exists. [Measurement and decision](HYBRID.md)

The optional Windows managed benchmark starts a dedicated portable CLI with cloud functionality disabled. It verifies the process and this machine's addresses before each prompt. The existing-service mode still requires a visible socket table. Neither mode is a Worker binding. See [local measurement](HYBRID.md).

RC5 combines the RC4 provider privacy barrier with the narrow deterministic exclusion rule and advice checks. No local adapter is imported by the Worker. There are no changes to bindings, migrations or resource limits. [Release checks](DAY1.md)

Local benchmark preflight reads both Windows TCP address families before model discovery and each prompt. It fails closed on missing visibility, multiple listeners or any other bind address on the trial port. This check is outside the Worker. [Trial steps](HYBRID.md)

The post-RC4 orchestrator can prove a narrow English exclusion from two matched premises before inference. The advice validator screens common invented collection dates. The Windows benchmark in `scripts/local-feasibility.mjs` runs outside the Worker. It has no access path to application records or tools. [Trial procedure](HYBRID.md)

## RC4 candidate

The existing research provider now selects a registered document recipe or the existing search transport for each reservation. See [retrieval and validation](research.md). The intelligence assignment carries scenario isolation through continuation and review. The Workers adapter builds a fresh standalone envelope only after checking the whole question against a small public vocabulary. Central grants, reservations, cooldown and delivery fences still apply. The [companion design](HYBRID.md) is unimplemented.

## Unreleased comparison correction

`publishers.billingSearch` preserves the user topic for joint queries. `provider.readSource` selects one bounded passage from each record. `findings.billingScope` excludes unrelated media and Studio usage in both fresh and retained evidence. `synthesis.synthesize` lists legal source and fact pairs after filtering while retaining original URL associations. `dimensions.researchDimensions` checks requested plan terms separately from unit evidence. Validation still rejects unsupported selectors, changed text and ambiguous source numbers. No new provider, storage, retry or search allowance. [Acceptance evidence](V1_ACCEPTANCE.md)

## RC3 execution path

`decompose` keeps directives with the original question. `breakEven` accepts one unambiguous product and three whole amounts. `orchestrate` sizes drafts by depth and explicit length, while `ExecutionBudget.infer` limits late attempts. A shortened draft skips review. A shortened reviewer output falls back to the complete draft. The trace distinguishes an unrequested review from a required incomplete one.

`publishers.ts` maps named products to documentation hosts. A fresh two-publisher request can spend one extra metered lookup on a missing publisher, leaving one operation for synthesis. `Pending.searchedIds` prevents network replay after retention expires. Only explicit plans retain bounded public material. Incomplete comparisons keep the section open. See [operator evidence](PHONE_ACCEPTANCE.md).

## RC2 request lifecycle

`ModelRegistry` supplies the deadline to `GeminiProvider`. `ExecutionBudget` reserves each attempt and records its outcome and elapsed time. The expired-cooldown probe uses a D1 lease for the remaining update window. Profile recall reaches the permission-checked profile resolver through `orchestrate`. Self-contained hypothetical cases and explicit supplied-facts requests omit stored background and prior turns. Comparative synthesis ranks retrieved source/fact pairs and renders selected evidence on the server. Only an explicit `/plan` can retain a bounded report with its exact public query for the next `/continue`. [Verification](V1_FINAL.md)

## V1 text rollout

The private-message validator checks attribution before allocating a delivery lease and before accepting original text for a continuation. Once a lease exists, an exhausted normal admission budget still permits a narrow set of typed revocations. Provider budgets remain independent. `/health` exposes the application version in `X-Jarvis-Version` with `Cache-Control: no-store`. The release template binds D1 and the daily cleanup trigger. Each optional integration requires separate configuration. [Production gates](V1_RC1.md)

## Model routing and recovery in 0.6.0 RC1

The webhook constructs a request-scoped `ModelRegistry`. The orchestrator marks a standalone question eligible only when it requires no history, attachments, profile, review or compound context. `publicEnvelope` independently validates the question and builds the Workers AI input from scratch. Capability and permission checks precede resource and latency selection. `ExecutionBudget.infer` atomically reserves a slot and output allowance under the delivery lease. The provider registry owns cooldown and one recovery attempt. Both adapters use the same link validator. D1 stores numeric usage and health metadata. [Interfaces, routing and limits](provider.md)

## Voice and Calendar in 0.5.0 RC1

The webhook authenticates the private owner before creating a bounded voice request. The speech adapter validates Ogg Opus, reserves usage, transcribes and feeds the existing command pipeline. Public spoken questions explicitly use an isolated inference request. Delivery staging precedes synthesis. The tool policy reserves speech and free/busy operations for the host with a current grant. Model-created jobs cannot select them.

The Calendar callback consumes hashed state. A one-use confirmation in the originating chat gates the Google exchange. AES-GCM envelopes bind tokens to an owner and purpose. CalendarSource supplies labelled busy intervals to the manual planner and interactive briefing. Evening planning ranks matching recorded tasks within their deadline groups and preserves dependencies and buffers. [Setup and lifecycle](VOICE_CALENDAR.md)

## Continuation, focus and dispatch controls

`src/agent/assistance.ts` describes blocked work and owner input. `src/agent/jobs.ts` persists step state, reservations and recoverable results. `src/executive/focus.ts` reads recorded commitments and deferrals. `src/scheduling/controls.ts` owns pause, dispatch accounting and retry eligibility. Extend workflows through the existing registry and execution budget. [Commands and recovery rules](PROACTIVE.md)

## v0.4.0 scheduled entry point

The quarter-hour cron calls scheduling/engine.ts. A D1 occurrence key, lease and current consent guard the read and dispatch stages. scheduling/workflows.ts defines the allowed workflows and runs public research through the existing tool policy, owner admission lease and ExecutionBudget. executive/briefings.ts builds deterministic summaries. The existing daily trigger performs cleanup. [Schema, lifecycle and limits](PROACTIVE.md)

The stabilization pass preserves the Worker entry point and schema. Direct profile access diagnostics precede general contextual selection. Pending approvals retain the original absolute expiry until use or renewal after expiration. [Regression evidence](STABILIZATION.md)

Telegram authentication, owner checks, per-user admission and a D1 delivery lease run first. Commands and a small grammar for explicit natural-language memory requests go to local handlers. The assignment handler decomposes recognized compound requests. Other text goes through the [router](../src/intelligence/routing.ts) and [orchestrator](../src/intelligence/orchestrator.ts).

| Path | Behavior |
| --- | --- |
| Quick conversation | Uses a compact answer budget and skips saved-record retrieval. Opt-in recent history supports follow-ups. |
| Analysis and strategy | Selects frameworks for the question, elicits binding constraints and considers concrete alternatives, risks and a next action. |
| Critical review | A request for critique gets a single critique. Recognized consequential decisions, such as leaving a job or migrating production, can receive a separately budgeted review of the draft. A failed review is disclosed alongside the draft. |
| Business, technical and learning | Selects professional guidance for the domain. The library contains 14 reasoning frameworks and 11 original knowledge topics. Only a small matching selection is attached. |
| Goal alignment | Retrieves the owner's relevant, authorized priorities and constraints. The guidance treats family time, recovery and recreation as legitimate commitments. Missing goals lead to a question rather than invented context. |
| Research | Recognizes public freshness needs or accepts a manual query. At most one Tavily request per search supplies the evidence. Public evidence can enter a separate budgeted Gemini synthesis request. Caching is opt-in at deployment. [Research behavior and limits](research.md) |
| Memory management | Reads and writes in the owner's D1 scope. Editing, sharing, archiving and confirmation are application operations. The owner can manage grants using `/memoryhelp`. |

Long ambiguous messages may use a short Gemini classification. Only allowlisted advisory labels are accepted. The result cannot authorize tools or change sharing. Ordinary short requests skip classification. The initial deterministic rules cover English wording; some paraphrases and other languages will fall through to ordinary chat. `/decide` and `/research` remain available. [Guidance library](../src/intelligence/library.ts)

## Budget settings

Set these integer values under `vars` in `wrangler.jsonc`, or in local development variables. Defaults below apply when values are absent. Zero disables the corresponding allowance. Invalid nonempty strings are treated as zero. Per-account provider quotas remain separate.

| Setting | Default | Counts or controls |
| --- | ---: | --- |
| MAX_MODEL_CALLS_PER_DAY | 40 | Model attempts per owner per UTC day, including optional classifications and reviews |
| MAX_SEARCHES_PER_DAY | 10 | External searches per owner per UTC day; cache hits cost no search reservation |
| MAX_OUTPUT_TOKENS_PER_DAY | 24000 | Sum of requested output ceilings per owner per UTC day |
| MAX_OUTPUT_TOKENS_PER_CALL | 1200 | Upper bound on the output tokens requested for one inference |
| MAX_EXTERNAL_CALLS_PER_UPDATE | 3 | Total model and search reservations for one Telegram update across retries |
| MAX_EXECUTION_MS | 24000 | Wall-clock window for outbound AI and search work, with shorter provider-specific deadlines |
| RESEARCH_CACHE_SECONDS | 0 | Per-owner research cache retention, up to 86400 seconds and 16 reports |

D1 makes each reservation atomically before network I/O. Failed attempts remain counted. A classifier reserves enough headroom for an answer. The execution window covers external intelligence work; Telegram delivery and D1 persistence have separate lifecycles. Output reservations bound requested generation, while input sizes are bounded by message, history and attachment limits. `/usage` reports local reservations. Provider dashboards report actual tokens, quota and charges.

Quantitative lookups may request Markdown in the same basic Tavily call. research/quantity.ts selects whole metric/tier rows or scoped limit rows before synthesis. The adapter caps the HTTP body and per-source scan. intelligence/evidence.ts supplies business-stage guidance and narrow output guards. A transient Gemini 503 can re-enter inference once after a fresh D1 reservation and deadline check. Telegram delivery and research remain outside that retry. [RC2 verification](RC2_REPORT.md)

Migration 0006 adds a profile field on existing memory rows and a 15-minute owner-scoped import preview. Profile text stays in the original memory record. Explicit profile queries run permission filters before selecting any context. Import confirmation and its reply share the delivery transaction. The preview token identifies exactly one owner draft.

Migration 0007 stores owner-scoped jobs and single-use action approvals. /job explicitly saves a bounded objective. /run executes one validated step. /jobs ID displays its recorded results. Tool descriptors in agent/tools.ts define input checks, privacy, resource use, retry and policy level. Job claims are lease-guarded. Internal writes and approval consumption commit with the Telegram reply. A lost external result is reported as unknown. Model suggestions can only become display steps. No external-write adapter is enabled.

Migration 0008 introduces local tasks, milestone progress, goal metadata linked to existing memories, fixed commitments, daily plan settings and pending reminders. executive/commands.ts maps explicit owner commands to validated handlers. Each handler returns typed Changes. Repository.stage runs their prepared statements under the update lease. The planner consumes ScheduleSource and returns suggested blocks and explicit deferrals. A future calendar reader must implement its own scoped permission checks before returning commitments. A future scheduler must atomically claim a pending idempotency key and persist a delivery outcome. The current cleanup schedule sends no notifications. [Owner command reference](V030_RC1.md)

## Execution environments

This release runs the advisory workflows in the cloud Worker. The provider interface, scoped data retrieval and server-side budgets are the integration points for a future local provider or Windows worker. Local, hybrid and offline execution will need device availability, secure transport, provider-specific grants and explicit failure policy. Calendar scheduling, proactive notifications and autonomous client actions are deferred.

## Interfaces for maintainers

| Modules | Input, output and boundary |
| --- | --- |
| src/index.ts and config/env.ts | handle(request, env, fetcher) authenticates POST /telegram, claims the update, builds adapters and stages the reply. The public GET /health is unversioned. scheduled runs bounded-retention cleanup. Keep fetch injectable. |
| security/input.ts and telegram/messages.ts | authenticates checks the webhook secret. privateMessage checks sender, private chat, allowlist, freshness and text. Only the owner's own reply can supply original text for a continuation. chunks and numberedChunks must preserve their respective format versions across retries. sendText uses plain text. |
| telegram/commands.ts, memory-commands.ts and natural-memory.ts | respond maps owner input to a reply and typed Changes. The local grammar recognizes explicit memory intent. Commands decide which mutations are permitted. Model prose has no command-dispatch path. |
| intelligence/runtime.ts and budget.ts | capabilities derives full or brief descriptions from configuration and owner settings. Execution records current-update events including actual Gemini attempts, returned texts, review completion and provider failures. A response can still be incomplete or fail evidence validation. ExecutionBudget wraps provider interfaces and reserves calls and output ceilings against the active D1 lease. |
| intelligence/routing.ts, assignment.ts, orchestrator.ts, library.ts and agent/assistant.ts | route returns mode, depth and escalation flags. decompose identifies numbered objectives or selected clauses. assignment handles one research section and a batch of up to three advisory sections. orchestrate selects guidance, granted records and optional review. assistant supplies the explicit selected-memory path. Continuation uses owner-scoped state and new update budgets. Newline bullet lists keep the preamble in advisory context. An unanswered or truncated numbered section remains pending. Explicit plans can retain up to 1,800 characters of validated public evidence. Currency arithmetic uses integer minor units and declines ambiguous expressions. |
| providers/types.ts, http.ts and gemini.ts | AIProvider.generateResponse takes typed messages, system guidance, optional purpose, token ceiling and incomplete callback. It returns text or a sanitized ProviderError. Provider HTTP code enforces timeouts and handles upstream failures. Add any future provider behind this contract and implement separate provider grants. |
| research/query.ts, provider.ts, cache.ts, findings.ts and synthesis.ts | preparePublicQuery screens the public section. ResearchProvider.research currently returns a formatted evidence string. Tavily filters sources and links. The optional owner cache retains evidence with a TTL. evidence parses that format into SourceRecord objects. findings derives bounded candidate facts from complete passages or recognized table cells. synthesize lets the model rank their source and fact positions. The server renders the original text and retrieved links. Missing or invalid selections yield labelled excerpts. Keep history and private memories out of this isolated request. |
| memory/intelligence.ts and repository.ts | MemoryEdit and Changes describe mutations. Repository.claim returns busy, done, work or send. stage commits a guarded reply and changes together. checkpoint advances only the acknowledged chunk. complete clears the reply. canAsk and relevant enforce explicit and automatic grants. Never let an adapter write D1 permissions. |
| scripts and evaluation | telegram.mjs handles owner discovery and verifies webhook registration. smoke.mjs runs the dry-run bundle in workerd. evaluate.mjs supports offline routing and named real-provider cases using fresh local SQLite and simulated Telegram. Never direct this harness at production D1. |

SQL 0001 establishes owner settings, memories, turns and delivery leases. 0002 upgrades memory metadata and grants. 0003 accounts for provider reservations. 0004 stores bounded research reports. 0005 adds per-owner retention, a delivery format discriminator and pending work. The Worker and schema must be selected together. [Audit](AUDIT_REPORT.md) · [Testing](TESTING.md) · [Recovery](HANDOVER.md)
