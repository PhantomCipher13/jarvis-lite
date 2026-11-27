# Request routing, context and cost

Telegram authentication, owner checks, per-user admission and a D1 delivery lease run first. Commands and a small grammar for explicit natural-language memory requests go to local handlers. Other text goes through the [router](../src/intelligence/routing.ts) and [orchestrator](../src/intelligence/orchestrator.ts).

| Path | Behavior |
| --- | --- |
| Quick conversation | Uses a compact answer budget and skips saved-record retrieval. Opt-in recent history supports follow-ups. |
| Analysis and strategy | Selects frameworks for the question, elicits binding constraints and considers concrete alternatives, risks and a next action. |
| Critical review | A request for critique gets a single critique. Recognized consequential decisions, such as leaving a job or migrating production, can receive a separately budgeted review of the draft. A failed review is disclosed alongside the draft. |
| Business, technical and learning | Selects professional guidance for the domain. The library contains 14 reasoning frameworks and 11 original knowledge topics. Only a small matching selection is attached. |
| Goal alignment | Retrieves the owner's relevant, authorized priorities and constraints. The guidance treats family time, recovery and recreation as legitimate commitments. Missing goals lead to a question rather than invented context. |
| Research | Recognizes public freshness needs or accepts a manual query. At most one Tavily request per search supplies the evidence. Source text stays outside inference. Caching is opt-in at deployment. [Research behavior and limits](research.md) |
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

## Execution environments

This release runs the advisory workflows in the cloud Worker. The provider interface, scoped data retrieval and server-side budgets are the integration points for a future local provider or Windows worker. Local, hybrid and offline execution will need device availability, secure transport, provider-specific grants and explicit failure policy. Calendar scheduling, proactive notifications and autonomous client actions are deferred.
