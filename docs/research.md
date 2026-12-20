# Research

## RC4 retrieval

`publisherDomains` and `researchDimensions` describe the requested comparison. `retrieveEvidence` splits supported official two-publisher cases. `completePublisherCoverage` can add one scoped lookup and retains a completion marker. `officialPages` in `src/research/documents.ts` chooses up to three fixed pages per supported publisher for basic Tavily extraction. Unrecognized topics keep the search path. Never follow arbitrary links. The common limits are eight seconds and 768 KiB per lookup within the shared deadline. A changed table, incompatible scope or missing page can leave a gap.

`findings` produces eligible facts. Gemini selects references, and `synthesize` verifies selectors and groups the original evidence by dimension. Decisions remain conditional. Cross-check live terms before relying on a comparison. A retained snapshot can be older than its retrieval date. Known superseded claims are blocked even when a failed synthesis would otherwise expose the old excerpt. [Day 1 findings](DAY1.md).

## Current comparison behavior

For a current official comparison, use an explicit public `/plan` request. A retained reply can be resumed with `/continue`. Missing evidence may remain missing after another synthesis attempt. Inspect the cited product, unit, plan and date directly before making a decision. A video-only rate or web UI policy cannot establish general API pricing. See [the unreleased correction and limits](V1_ACCEPTANCE.md).

Ask a public question such as “What are the current Cloudflare Workers free-tier limits?” The router can choose research on your behalf. Use `/research site:developers.cloudflare.com Workers free tier limits` to specify the publisher. This route requires a Tavily key with available quota.

## What leaves the Worker

Tavily receives one query of up to 400 characters and, optionally, a domain restriction. The input is the current question. Stored memories, goals, journal entries, Telegram identity and conversation history are excluded. For mixed requests with an identifiable public subject, the query builder can construct a topic using only a recognized product name and requested facts. For example, “Research Cloudflare Workers pricing for my client Nightingale” sends “Cloudflare Workers pricing”. Ambiguous personal requests prompt for a public topic. Credential and personal-identifier checks cover recognizable patterns. A bare project name or unlabelled personal detail can still resemble a public search term, so use public wording even on a private Telegram bot. Tavily can use parts of queries to improve responses and can share a query with a search index provider. [Tavily privacy policy](https://www.tavily.com/privacy)

## How to read a report

The server creates a list of candidate facts from bounded source records. Gemini ranks the candidates by source ID and fact position. The server checks each selection and renders the original evidence and retrieved link. Recognized official quota tables require an intact Free/Paid column mapping. Incomplete sources, changed claims, invalid selections and unavailable synthesis produce labelled excerpts. Live tests found that the D1 pricing result can omit the requested row entirely. [RC1 evidence](PHASE1_REPORT.md)

Each cache miss reserves one search and makes one basic Search API request. The adapter requests five results. It uses the requested publisher, keyword matches and Tavily relevance scores to filter hits, prefers documentation and government hosts, and removes repeated URLs and identical passages. Tracking parameters are ignored for deduplication. The user sees the actual retrieved URL. [Search API](https://docs.tavily.com/documentation/api-reference/endpoint/search)

Up to three short findings are drawn from source excerpts. Each numbered title, passage and link comes from one result record. A source date, if present, is Tavily’s estimate of publication or update. The report also supplies the UTC retrieval date. If two passages report different quantities for the same unit and period, the report cites both figures and identifies which scopes to check. It can also flag opposite eligibility or availability statements about the same subject. Different products, regions, versions and effective dates can explain an apparent conflict. Missing dates and other differences still require reading the source. Digital signature checks, independent page fetches and comprehensive fact-checking are outside this workflow. [Tavily result fields](https://docs.tavily.com/documentation/api-reference/endpoint/search)

The renderer extracts bounded evidence with local code. Upstream generated answers, extra links embedded in returned prose, instructions in search results and model-generated citation numbers have no authority to call tools or change memory. Missing keys, empty results, upstream failures and quota exhaustion return explicit status. No alternate paid endpoint is selected.

## Retention and costs

Keep `RESEARCH_CACHE_SECONDS` at its default of `0` to disable cache writes and reads. To approve a temporary cache for your deployment, set a positive number of seconds in the Worker's configuration, up to `86400`. Each owner can retain up to 16 successful source-linked reports in D1. The lookup key is a digest of the owner, provider version and normalized query. A digest is an index, not encryption. The report itself contains the public source excerpts in readable form. A hit displays the original retrieval date and avoids another Tavily call and search reservation; synthesis can still reserve a Gemini call. Shortening the setting immediately limits which reports can be served. Scheduled cleanup purges expired rows, and `/clearcache` erases the current owner's rows immediately. Provider records, D1 recovery copies and Telegram's copy follow their own policies. Tavily allows caching search excerpts subject to publishers' rights. [Tavily output retention](https://help.tavily.com/articles/1612400809-storing-caching-retaining-output)

The local default is 10 search reservations per owner per UTC day. View reservations with `/usage`. A failed provider request still consumes its local reservation. The upstream Researcher plan includes 1,000 credits per month across the account, with one credit per basic search. Keep pay-as-you-go disabled for a zero-spend deployment. The local counter and the Tavily account have different scopes and reset periods. [Tavily plans and credits](https://docs.tavily.com/documentation/api-credits)

## Gemini grounding feasibility

Reviewed against provider documentation on 25–26 November 2026.

| Capability | Decision for this release |
| --- | --- |
| Google Search with `gemini-3.5-flash-lite` | Ordinary text inference has a Free tier. The model's Google Search grounding entry lists API Free as unavailable. The paid-tier allowance and AI Studio experiments do not grant the deployed bot a free search allowance. [Model pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) |
| Legacy 2.5 Flash family | The 2.5 Flash-Lite table lists up to 500 free grounded prompts per day, shared with Flash. Google restricts 2.5 access to prior active users. The 2.5 Flash endpoint is scheduled to route to 3.5 Flash-Lite on 1 December. Google also requires associated Search Suggestions and restricts caching and modifying Grounded Results. Telegram Bot API formatting cannot render the supplied suggestions widget as designed. This release uses no legacy grounding fallback. [2.5 Flash-Lite pricing](https://aistudio.google.com/docs/pricing#gemini-2.5-flash-lite) · [Model access and transition](https://aistudio.google.com/docs/deprecations#gemini-2.5-flash-models) · [Grounding terms](https://aistudio.google.com/docs/terms#grounding-with-google-search) · [Search Suggestions](https://aistudio.google.com/docs/google-search#understanding-the-grounding-response) · [Telegram formatting](https://core.telegram.org/bots/api#html-style) |
| Gemini URL Context | Google lists this tool as free on eligible Free projects and lists 3.5 Flash-Lite as supported. It retrieves given URLs. Retrieved content contributes to model input tokens, which Google reports after the call. A page can supply up to 34 MB, and the published interface exposes no per-page input-token cap. Enabling this path would let a single URL consume a disproportionate share of a small project quota. It is disabled for v0.2. [Tool pricing](https://aistudio.google.com/docs/pricing#pricing-for-tools) · [URL Context usage and limits](https://aistudio.google.com/docs/url-context#token-count) |

Gemini remains the configurable inference provider. A credentialed Telegram exchange and public-source comparison are still needed to establish whether the deployed accounts deliver the expected results. The local tests exercise scored, contradictory, duplicate, untrusted, missing and expired records with simulated network responses.
