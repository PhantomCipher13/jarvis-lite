# Inference and research

## RC5 activation

The binding is installed and Gemini remains primary. Check owner consent with `/providers`. Use “What is gravity?” for a simple public diagnostic. An answer by Gemini is normal when both providers are healthy. An isolated primary failure with live secondary inference succeeded for gravity. Two DNS trials returned HTTP 200 but no accepted answer. One confirmed link rejection. Keep citation validation intact. See [actual accounting and test boundaries](TESTING.md). The earlier RC4 and RC3 deployment descriptions are historical.

## RC4 candidate

The limits below are unchanged. A Tavily basic extraction uses one search reservation per publisher call, even if it requests multiple registered pages. Measure credits separately. [Extraction](https://docs.tavily.com/documentation/api-reference/endpoint/extract) · [Credit accounting](https://docs.tavily.com/documentation/api-credits). Production fallback remains off. After the separate operator and owner gates below, use `/providers on`, `/providers` and `/providers off` in the private chat. An eligible example is “How does DNS work?” Most free-form prompts are intentionally ineligible. Never manufacture a production outage to test it. [Current evidence](DAY1.md).

## RC3 operational limits

Normal limits are 40 model attempts, 24,000 reserved output tokens and 10 searches per owner per UTC day. Three external operations and 24 seconds are available per update by default. An attempt starting with less than four seconds remaining requests at most 360 output tokens. An official comparison can consume two search reservations. The standalone evaluation harness uses isolated SQLite sessions. Monitor account-wide use separately.

Workers AI remains gated by the private `AI` binding and the individual consent controls. The shared allocation is 10,000 neurons daily. Standard stateless inference has limited retention exceptions. Cloudflare may retain operational metadata and says it excludes customer content from model training. [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [Data use](https://developers.cloudflare.com/workers-ai/platform/data-usage/) · [Integration gates](PHONE_ACCEPTANCE.md)

## RC2 timeout and usage configuration

`GEMINI_TIMEOUT_MS` is optional. Omit it for 12,000 ms. A positive integer override is capped by the configured update limit and by the actual time remaining at call start. A malformed value prevents the adapter from sending the request. The normal update budget is 24,000 ms and three external calls. Eligible short transient failures can retry once after jitter. A long `Retry-After` suppresses immediate recovery. A reserved call, an answered call and provider-reported tokens are separate fields. Search completion includes outcome and elapsed time. [Observed provider performance](V1_FINAL.md)

## v0.6.0 RC1 · 7 December 2026

### Operator setup

The default route is Gemini alone. Neither the existing speech binding nor an owner's voice preference authorizes text inference through Cloudflare. Keep the production configuration unchanged until deployment and provider activation are approved separately.

1. In the intended account, verify Workers Free, access to the selected model, remaining account-wide neurons, other AI consumers and absence of paid billing or prepaid Gateway credits. Retain the existing Gemini free-tier and data-use checks. Wrangler did not confirm an authenticated account during RC verification.
2. For a separately approved rollout, bind Workers AI as `AI` in the private Worker configuration. Set `PRIMARY_INFERENCE=gemini`, `SECONDARY_INFERENCE=workers-ai` and `WORKERS_INFERENCE_ENABLED=1`. The adapter pins `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. Supported route names are `gemini` and `workers-ai`. Use `none` to omit a role. Reversing the two names prefers Workers AI for permitted public text while leaving Gemini available for its private or specialist workflows.
3. The owner checks `/providers` and types `/providers on` in their authenticated private Telegram chat. This allows standalone public questions and omits all stored context from the alternate payload. The operator flag alone grants no owner permission. `/providers off` revokes future reservations. To disable this provider across owners remove the flag from the private deployment configuration.
4. Inspect `/capabilities`, `/trace QUESTION` and `/usage`. With Workers AI in the configured order, model-assisted replies identify contributors and their roles. A classification, a draft answer, evidence synthesis and critical review have different purposes. Final application validation and delivery are separate events.

### Routing, limits and recovery

Both model adapters implement `AIProvider.generateResponse(AIRequest): Promise<string>`. The request includes a bounded output limit, role-tagged messages, purpose, sensitivity-related attachment count, optional public question and completion/usage callbacks. Legacy call sites without an explicit public envelope are Gemini-only. The alternate input contains a fixed system instruction and the single validated public question. Classification, review, selected memory, history, compound instructions, Calendar context, job planning, evidence synthesis and isolated public-voice inference retain their original destination constraints. Review for consequential decisions remains selective.

The registry filters candidates by role, binding, permission, requested capability and persistent health. For public tasks it checks remaining output tokens and the account-wide local Workers AI reservation pool. When both providers have samples, a routine question may use the route with materially lower observed latency. Standard reasoning follows the configured order unless the other route fits the remaining budget better. Latency is a weighted average of successful calls, and provides no initial estimate for a new route. Quality routing uses task and adapter capability rules. It has no live answer-quality score.

The original daily model, output-token, per-update operation and wall-clock limits remain authoritative. A lease-guarded D1 reservation precedes each call, including retries. Recovery can use one additional inference attempt per update. HTTP quota errors skip immediate same-provider retry. A transient 503 without a retry instruction can retry once when no eligible alternative exists. Cooldowns survive Worker restarts. The minimum transient cooldown is 30 seconds and quota cooldown is 300 seconds. Gemini Retry-After extends that window up to one day. A later authorized request can acquire one recovery probe. Output validation failures cannot trigger a second provider. After an interrupted work lease the application does not replay an existing model reservation for the same Telegram update. A staged reply can still finish delivery. Use the displayed continuation instructions for unfinished work, or inspect `/jobs` for a durable job.

`provider_usage` records destination, attempt outcome, elapsed time and reserved tokens. Returned input/output token counts are stored separately when provided. Missing values stay unknown. Historic pre-0017 model rows are attributable to Gemini, with unknown outcomes and actual usage. Prompt contents and credentials are excluded from this ledger. Provider dashboards remain authoritative for billed usage.

### Provider assessment

| Candidate | Evidence and release decision |
| --- | --- |
| Gemini Flash-Lite | Existing integration and prior project evaluations support keeping Gemini as the default for reasoning, review and provider-granted records. Google's Free terms can involve product improvement and human review. Confirm the project's current quota and eligibility independently. [Pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [Terms](https://aistudio.google.com/docs/terms) |
| Workers AI Llama 3.3 70B FP8 Fast | Cloudflare documents a messages-based text interface. Meta publishes instruction-following and reasoning benchmarks for the source model. These inform suitability for a bounded public answer. They do not establish JARVIS answer quality for Cloudflare's quantized deployment. This is the optional implemented adapter. [Cloudflare model](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/) · [Meta model card](https://huggingface.co/meta-llama/Llama-3.3-70B-Instruct) |
| Workers AI Gemma 4 26B A4B | The documented 9,091 input and 27,273 output neurons per million tokens are lower than the selected Llama model's published rates. It is a future cost comparison if live acceptance justifies another adapter. No JARVIS execution or comparative quality result exists for this candidate. [Model](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) · [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) |

Workers AI publishes 10,000 free neurons per UTC day across the account. For the selected Llama endpoint the published rates are 26,668 neurons per million input tokens and 204,805 per million output tokens. A hypothetical 400-input/120-output-token response is about 35.25 neurons. The application reserves conservatively from UTF-8 bytes plus template overhead and the maximum output allowance. Its inference pool is 1,800 estimated neurons per UTC day across owners of this D1, separate from the existing 2,500 estimated speech pool. Other services can consume the same account allowance. No paid billing was activated and no real model consumption was measured during this phase. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)

Cloudflare describes standard stateless inference as processing content as needed for delivery, subject to legal and safety exceptions. It describes operational metadata retention and states that customer content is excluded from model training. Gateway logging, caching and stateful services have separate retention implications. The adapter uses the native binding. The model's own license also applies. [Cloudflare data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/) · [Model terms](https://huggingface.co/meta-llama/Llama-3.3-70B-Instruct)

### Future local inference interface

A laptop adapter would implement the same text request and validated result contract, declare supported purposes and destination-specific permissions, and report actual usage when known. It needs authenticated transport, a reachability deadline, an independent budget and explicit owner grants. All routing and reservations belong to the Worker. No local endpoint, background listener or remote-execution facility is part of this release.

### Release evidence and rollback

| Local checkpoint | Automated tests |
| --- | ---: |
| A · a39cd0e1 · adapter registry, permissions and accounting | 138 |
| B · 17aa5d54 · routing and deterministic arithmetic | 140 |
| C · 4c8a7cb8 · interruption and outage recovery | 142 |
| D · annotated tag v0.6.0-rc.1 · final integration | 147 |

All four checkpoints passed strict TypeScript, 18 offline routing fixtures, local D1 and bundled workerd verification on Node 24.19.0. The final dry run measured 272.43 KiB, 80.73 KiB gzip. A fresh ledger recorded migrations 0001–0018. A populated 0016 fixture retained legacy usage, restricted memory and voice preferences with zero alternate-provider grants. Worker integration exercised an intercepted 503 outage, two bounded attempts, duplicate delivery, cooldown and working arithmetic. Earlier voice, Calendar, reminder, authorization and continuation regressions also passed. Secondary-provider payloads and failures were simulated. Current account eligibility, live comparative quality, provider latency, actual neuron consumption and production readiness remain open.

The configured GitHub origin and read-only Actions workflow were retained. The local remote-tracking ref for v0.5.0 matched 70ff2ca6. The remote query required credentials and Windows Credential Manager supplied none to this process. The owner handles publication. From the repository root use `git push --atomic origin refs/heads/feature/v0.6.0-model-resilience refs/tags/v0.6.0-rc.1`, then verify the remote branch, peeled tag and hosted CI.

Before deployment, refresh the live migration ledger, active Worker version, cron settings and D1 recovery bookmark. From v0.5.0 schema 0016 apply 0017 and 0018 in order after approval. If production is still at the historically observed 0004, rehearse the entire intervening sequence from that schema. The migrations preserve existing grants and data. Start with Gemini alone and smoke-test authenticated text, permission enforcement and usage before considering a model switch.

For a local rollback from a clean checkout use `git switch --detach v0.5.0-rc.1`. For a future production rollback disable alternate inference, keep new D1 rows and route traffic to the previously recorded Worker version. Preserve the older proactive-trigger safeguards if the rollback target predates scheduling. Database restore requires separate reconciliation of newer owner writes. After owner acceptance freeze major features and proceed to security review, hosted CI and authorized integration acceptance. A bounded synthetic quality check should record matched questions, outputs, latency, quota deltas and unsupported claims for each eligible provider before broader activation.

## Earlier provider setup

Provider documentation checked on 24–26 November 2026. Account eligibility, quotas and billing settings must be checked in each deployer's own account.

## Gemini for conversation and decisions

The default model is `gemini-3.5-flash-lite`. Google lists it as a stable, low-latency text-output model with free-tier text input and output. At review time, Google had announced no shutdown date. Set `GEMINI_MODEL` to change the model after checking its endpoint support and pricing. Each inference call uses text-only `generateContent` with a 12-second deadline and an output ceiling set by the workflow and remaining local policy. The default per-call ceiling is 1,200 tokens. Simple questions, optional classifications and critical reviews have separate reservations. [Model card](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) · [Pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [Model lifecycle](https://aistudio.google.com/docs/deprecations) · [REST reference](https://aistudio.google.com/api-reference/generate-content)

Google documents `generateContent` request validation for this model. The adapter uses a final user turn and omits deprecated sampling parameters. Each request sets the REST field `store: false` to disable optional AI Studio request logging. Google's service data-use terms still apply. [Model-specific API changes](https://aistudio.google.com/docs/whats-new-gemini-3.6#api-changes-and-parameter-updates) · [Generate Content request fields](https://aistudio.google.com/api-reference/generate-content/generate-content) · [Request logging](https://aistudio.google.com/docs/logs-datasets#request-logging)

Create a dedicated Google AI Studio project and a restricted Gemini API key. For a ₹0 target, confirm that the project is on the Free tier and leave Cloud Billing unlinked. The project shares requests per minute, input tokens per minute and daily requests across its keys. Daily requests reset at midnight Pacific time. Read the current numerical limits for the selected model in **AI Studio → Rate limits**. Google publishes account-specific limits and capacity can vary. A Codex or ChatGPT subscription supplies no Gemini runtime credit. [Key setup](https://aistudio.google.com/docs/api-key) · [Limits and units](https://aistudio.google.com/docs/rate-limits) · [Project limits](https://aistudio.google.com/rate-limit)

**Check suitability before using the key.** Google's API terms cover professional or business developer use and require users to be at least 18. Making an API client available to users in the EEA, Switzerland or the UK requires a paid service. India appears in the supported region list. For unpaid services, Google may use submitted content and generated replies to improve products and may involve human reviewers. The terms include regional data-use qualifications. Keep personal information, credentials, confidential client material and private project details out of prompts and of any context you enable for Gemini. Deleting a D1 record only affects your own application's copy. [API terms](https://aistudio.google.com/docs/terms) · [Supported regions](https://aistudio.google.com/docs/available-regions)

## Tavily for web research

Google supports Search grounding on the selected model, but lists it as unavailable for that model on the Gemini API Free tier. Access in the AI Studio interface and the paid tier have different conditions. Lite uses Tavily's basic Search API. Create a Tavily key under its free Researcher plan, leave pay-as-you-go disabled and save it as `TAVILY_API_KEY`. The free plan currently includes 1,000 credits per month without a card. Each basic search consumes one credit. Other use of the same account draws on that balance. Lite reports a provider error if access or quota runs out. [Gemini grounding pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [Tavily plans and credits](https://docs.tavily.com/documentation/api-credits)

Send `/research site:developers.cloudflare.com D1 free tier row read limits` to consult a particular publisher. General queries work without the domain prefix. Tavily receives the query text and optional domain. Its policy allows using parts of queries to improve results and sharing queries with external search index providers in some cases. Use public search terms. [Search API](https://docs.tavily.com/documentation/api-reference/endpoint/search) · [Tavily privacy policy](https://www.tavily.com/privacy)

The search adapter filters five hits down to at most three source-linked findings. A retrieval date and any available estimated source dates accompany the passages. Open the cited pages before relying on changing prices or eligibility rules. The v0.2 research guide covers automatic routing, personal-detail handling, comparisons, caching and the model-specific evaluation of Google Search and URL Context. [Research behavior and feasibility](research.md)

## Verify your instance

1. After configuring your deployment, send a non-sensitive development question and check that it receives a model response. To check conversation continuity with synthetic data, send `/context on`, introduce a made-up project name, and ask a follow-up that requires that name. Send `/context off` afterwards to erase the stored turns and disable history.
2. Run the example research query and open one returned link. Check that its publisher and current page support the excerpt. Compare the retrieval date with any displayed source date.
3. Check AI Studio usage and the Tavily dashboard to confirm both calls reached the intended free-tier accounts. Keep the API keys in Worker secrets and local ignored development settings.

The automated provider tests use network fixtures to cover request shape, response extraction, output caps, timeouts, quota errors and research source provenance. A live request requires the deployer's credentials.
