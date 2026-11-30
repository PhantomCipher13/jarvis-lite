# JARVIS Lite 0.2.1 RC1 · Phase 1 implementation report

**Decision on 30 November 2026.** Keep this candidate local for owner review. The paid-to-free attribution defect is covered through the authenticated Worker entry point. Live evaluation still found an unanswered D1 quota question and unsupported assumptions in ordinary advice. The production deployment last identified in the audit was 0.2.0. The public health route exposes no version fingerprint. [Baseline audit](AUDIT_REPORT.md)

## Implementation and regression record

| Area | Change and verification |
| --- | --- |
| Runtime and permissions | The existing deterministic capability command and compact model context use configured providers, context settings and application budgets. The compact context explicitly describes unsupported scheduling and device access. Execution tracks actual Gemini attempts and returned text, including whether critical review finished. The real calendar case accurately described the limitation. |
| Task planning | Ordered questions, multiline bullets and recognized mixed clauses can include research and bounded advisory sections. Shared preamble stays with advice. Citation instructions stay with the preceding lookup. A batch contains at most one lookup and three advisory sections. A failed lookup yields to subsequent pending work. Numbered headings require a substantive body, and omitted or truncated work can continue under a new update budget. Structural checks cannot prove semantic completeness. |
| Research | The server derives candidate facts from bounded passages or a recognized official quota matrix with explicit tier, metric and units. Gemini ranks candidates. The server renders selected facts alongside retrieved URLs. Invalid positions, changed claims, recognizable source instructions and insufficient evidence produce a labelled fallback. Known Cloudflare free-quota searches prefer official documentation. Search/cache ownership and the public-only model boundary are preserved. |
| Context and advice | Selected guidance and optional critical review use the existing orchestrator. Only an explicit unfinished /plan can carry up to 1,800 characters of previously validated public findings forward. Ordinary continuations store positions and a fingerprint. Conditional gross sales use integer minor units for the supported currency grammar. Ambiguous numbers, recurring charges and cost expressions decline the deterministic calculation. |
| Delivery and failures | Existing numbered Telegram chunks, staged replies and acknowledged delivery cursors are preserved. The model cannot mark a missing or truncated section complete by printing an empty heading. A failed provider response consumes its reservation. |
| Changes | Production code in intelligence/assignment, budget, orchestrator, runtime, research/findings, provider, synthesis and telegram/commands. Evaluation runner, frozen scenarios, reliability tests, README, changelog, architecture, security, research, testing, roadmap and handover accompany this candidate. No npm dependency or migration was added. |

The baseline had 69 tests. Four new regressions failed before the fixes. The final suite passed 79 tests with zero failures or skips, including adversarial citation scope, units, negation, source instructions, money, bullets, citation qualifiers, bounded continuation, absent or invalid evidence, output truncation and existing retry/provider-failure paths. A simulated answer that only echoed its section title was replaced with substantive fixture text to retain the original completion expectation. All 18 offline routing fixtures matched. Strict TypeScript checking passed. All five migrations were present locally. Wrangler reported no outstanding local migrations. The bundled Worker passed the workerd/local-D1 smoke test with provider and Telegram traffic intercepted. Upload size was 118.80 KiB, 37.31 KiB gzip. [Testing procedure](TESTING.md)

## Live provider integration and qualitative review

Twelve synthetic cases and reference checks were committed at 278b903 before implementation. Each used the Worker handler, a fresh SQLite database, simulated Telegram delivery, real Gemini 3.5 Flash-Lite, and real Tavily when the case permitted it. Only the alignment case received an explicitly shared synthetic goal. Timing covers the local handler and provider round trips. The last column is the implementing agent's assessment of the actual answer against the frozen reference. Independent human scores remain open. [Frozen cases](../evaluation/phase1.json) · [Scoring rubric](../evaluation/README.md)

| First-pass case | ms | Gemini / Tavily attempts | Reported Gemini tokens¹ | Observed answer quality |
| --- | ---: | ---: | ---: | --- |
| Weekend stall | 2,224 | 1 / 0 | 873 | €30.45 conditional gross and a preorder test. Blurred the distinction between profit and contracted income. |
| Contract renewal | 3,539 | 2 / 0 | 2,125 | Considered a trial, refund terms and a vendor question. The review still overstated irreversibility given unknown contract terms. |
| Linear algebra | 2,104 | 1 / 0 | 759 | Gave a workable eigenvector exercise and a self-check. A time allocation would improve the 90-minute plan. |
| Cancelled call | 1,303 | 1 / 0 | — | Gemini returned HTTP 503. No advice was available to score. |
| Database latency | 2,101 | 1 / 0 | 828 | Suggested comparing query plans and p95 across releases. Assumed D1 and access to particular infrastructure metrics. |
| Family walk | 1,315 | 1 / 0 | 613 | Respected family time and asked about deadline pressure. |
| Project scope | 2,190 | 1 / 0 | 847 | Compared narrowing scope and declining. Treated an unsigned prospect as contracted income and understated the downside of declining. |
| Goal alignment | 1,498 | 1 / 0 | 754 | Used the explicitly granted demand-validation goal and proposed finding three prototype testers. |
| Calendar | 768 | 1 / 0 | 424 | Correctly disclosed the absence of calendar access and reminders. |
| Workers quota | 2,741 | 2 / 1 | 1,011 | Correct 100,000/day from a secondary source. Mistook the citation instruction for another section and left it unfinished. |
| D1 plus intake pilot | 3,518 | 2 / 1 | 948 | Honest excerpt fallback and a usable metric. Missed the D1 figure and supplied an unsupported 80% estimate and signup threshold. |
| Bicycle workshop, web declined | 3,023 | 1 / 0 | 1,015 | Compared a landing page and an in-person pilot without searching. Offered decision criteria, but assumed likely ownership of equipment and gave a cost estimate without a local basis. |

¹ Provider-reported total tokens can include input and output. Missing metadata on the 503 is unknown. The first pass used **15 Gemini attempts, two basic Tavily searches, 10,197 reported Gemini tokens, and 12,360 locally reserved output tokens**. Nine workflows produced answers without a partial-workflow or provider-failure marker. Two returned partial work. One failed at the provider. First-pass median latency was **2,147 ms** with a range of **768–3,539 ms**, including the failure. These timings exclude real Telegram delivery and production D1. The runner creates fresh local ledgers per case. It does not measure account-wide quota headroom, Worker CPU, production D1 row consumption or charges.

### Targeted diagnostics after the first pass

| Reused case | ms | Gemini / Tavily | Reported tokens | Result |
| --- | ---: | ---: | ---: | --- |
| Cancelled call | 1,085 | 1 / 0 | 643 | Provider recovered. Answer distinguished the single observed cancellation from several possible explanations and asked a neutral question. |
| Workers quota, first retest | 1,718 | 0 / 1 | — | Citation instruction no longer caused a second task. The official result included the answer in prose before an unrelated table. The parser discarded that prose and correctly labelled the resulting excerpts. |
| D1 plus intake pilot | 4,368 | 2 / 1 | 1,007 | Official passages discussed daily limits but lacked an eligible numeric finding. The assistant disclosed unfinished research, compared both intake methods and suggested timing organizer effort. |
| Workers quota, final retest | 1,628 | 1 / 1 | 216 | A regression now covers complete quota prose preceding a route-mode table. The reply cited the official 100,000/day limit and midnight UTC reset, without an unfinished section. |

Across both rounds, the harness made 19 Gemini attempts and five Tavily searches. Available Gemini usage totaled 12,063 tokens. No paid service was activated. The published D1 Free allowance was 5 million rows read per day when checked. The compound answer did not establish that figure from its retrieved excerpts. Reference pages for the two cases are [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).

## Operational handoff

- **Privacy and security.** Authentication, per-record provider grants, opt-in history and bounded reservations remain server enforced. Source selection verifies provenance and prevents a model from rewriting a selected fact. It cannot establish the truth, relevance or completeness of every retrieved passage. Raw live reports and operator configuration remain outside the source archive.
- **Resources and data.** Defaults remain 40 model calls, 10 searches and 24,000 reserved output tokens per owner per UTC day, three external calls per update, 1,200 output tokens per call and 24 seconds of external work per update. No production schema action was taken. A future upgrade from the last recorded 0004 production ledger needs the existing additive 0005. Verify the actual ledger first.
- **Checkpoint and rollback.** Candidate branch `fix/phase1-intelligence-rc`. Run `git rev-parse HEAD` in its clean checkout. The archive ZIP comment names its source commit. For local rollback, switch a clean checkout to `audit/phase-0-baseline` at `e1bb42df6aa57219943cf5ab1c4fc7001a7c64b0`. Stable 0.2.0 remains on main. There was no production rollout to reverse. [Deployment recovery](HANDOVER.md)
- **Next owner decision.** Prioritize reliable retrieval of missing D1 table rows within the one-search ceiling. Add independent human review of financial certainty and implicit assumptions on fresh scenarios. Deployment, real Telegram delivery and Android laptop-off acceptance remain separate owner-authorized steps.
