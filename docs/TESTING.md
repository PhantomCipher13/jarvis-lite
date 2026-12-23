# Verification and testing

## V1.1 preview

Use Node 24.19.0 in an isolated checkout with no provider secrets. Run these from the repository root.

```sh
npm ci
npm run typecheck
npm test
npm run evaluate
npm run evaluate:platform
npm run test:runtime
npm run test:browser
npm audit
```

The tagged RC5.2 source remains immutable. All 204 baseline tests are retained. Two version expectations in webhook and reliability now require 1.1.0-dev.1. Import paths follow the command move. The session fixture excludes web and scheduler keys when generating simulated Telegram updates. The 16 new tests cover owner sessions, mixed transport replay, budget enforcement, private memory and history, expired leases, deterministic intent and arithmetic, and WAV boundaries. The final local run passed 220/220 with no skips in 5.00 s and 18/18 original routing fixtures.

* Compiled Worker test runs workerd and local D1 with external HTTP intercepted. It verifies a locally signed Access assertion, one task write, duplicate rejection and the same task over Telegram, in addition to earlier transport tests. Bundle 376.23 KiB, gzip 111.42 KiB. No new migration.
* The browser test requires installed Chrome and uses a fresh headless context. The local fixture approves only the disposable lab and uses a synthetic microphone. On Chrome 159 it tested sign-in, denial before and after, conversation, task changes, inert HTML input, views, mobile width, capture, local validation and playback. One run measured 1.077 s of synthetic audio during 2.888 s of browser steps. Edge exited before the test on this machine. Hosted browser testing and real device acceptance remain separate. No paid or live inference was used.
* The development comparison in `scripts/platform-eval.mjs` went from 3/12 to 12/12 after corrections. These are repeatable offline cases. The separate [first-attempt variants](../evaluation/platform-variants.json) passed 12/12 with a synthetic goal and task. Their local handler mean was 3.67 ms, maximum 21.35 ms, excluding fixture setup. These checks score observed command outputs, scheduling, arithmetic and explicit failure notices. They do not measure model-generated reasoning, research accuracy or live latency. Keep the historical 11/17 frozen and 12/21 expanded results. The 90% general intelligence threshold remains unmet.
* The CI definition adds offline behavior and local Worker smoke. It has no deployment job. Run browser checks separately on an installed browser. The initial audit flagged ws via Miniflare and Wrangler. After pinning ws 8.23.4 the audit reported zero known vulnerabilities. This does not replace a live Access security review.

See [platform instructions](PLATFORM.md) and [web contract](WEB.md). The following notes describe earlier candidates.

## RC5.2 live speech failure

The controlled note returned `[V-OGG]`. No exact container condition has been reproduced locally. The operator disabled only the speech switch. The same tagged runtime remained at full traffic. Both webhook authentication controls passed and all 30 application table fingerprints matched again. Synthetic tests do not establish voice acceptance. See [next steps](VOICE_CALENDAR.md).

## RC5.2 deployment verification

Both hosted runs passed on the published commit. See the [rollout record](HANDOVER.md). Live checks covered the version header, queue, webhook authentication, bindings, cron triggers, owner settings, unchanged migration ledger and pre/post table fingerprints. They do not exercise the microphone, recognition or audio delivery.

## RC5.2 voice intake

Node 24 passed strict TypeScript, 204 automated tests including the prior 199, 18 offline routing fixtures, local D1 and compiled Worker smoke. The health assertion tracks the patch version. 16 repository voice tests plus nine additional isolated synthetic checks passed. The latter overlap the regression suite and are not another 25 independent full-suite cases.

The synthetic Ogg fixture uses mono Opus silence, checksummed pages, a continued tags packet, multi-packet audio pages, pre-skip, end trimming and a nonzero timestamp origin. The pre-fix validator rejected the offset fixture. A second regression reproduced rejection of a changed file ID with matching stable identity. Negative cases include identity disagreement, exact size, wrong path, malformed pages, excessive packet duration, impossible granules, expired deadline, voice retries, untrusted error details and replay. No owner recording was available. The [production failure](VOICE_CALENDAR.md) remains unlocalized until a staged reason code or successful acceptance is observed.

## RC5.1 production verification

The signed-in operator verified matching remote branch and annotated tag plus two successful hosted runs. The voice-off release passed with HTTP 200 health at 955 ms. An unlisted sender produced no delivery. Two synthetic authenticated owner commands delivered one part each. `/capabilities` took 1208 ms and a replay left one delivery record. `/providers` took 668 ms. Only the delivery table changed in that interval.

After the separate voice switch, health returned 200 in 802 ms. Both configuration checks confirmed 100% traffic, the registered webhook with an empty queue, HTTP 403 for a missing secret, 200 for an authenticated empty update, all 18 migration names, the existing secret names and 30 matching pre/post table fingerprints. Original grants and task presence were checked without exporting contents. The command walkthrough used the tagged source with synthetic SQLite for writes. It created no production tasks, reminders or commitments. Provider reservations alone cannot prove audio receipt, exact model inputs or independent mobile operation.

## RC5.1 patch verification

Node 24.19.0 passed strict TypeScript, 199/199 tests, 18/18 offline routing fixtures, local D1 migrations and the compiled Worker runtime smoke. The separate live read of the owner-confirmed original reminder found one attempt, one dispatch, one terminal sent record, no retained prepared text and no active schedule. No additional reminder was created.

On the published prefix checkpoint an ellipsis after an empty public voice prefix consumed a model reservation. After the guard, all nine additional synthetic cases avoided model reservations. The test set includes prior turns, business confidentiality, a personal address, Calendar and several incomplete prefixes. Replay uses one speech operation for each input. Unsupported audio still fails before download. Speech fixtures simulate transcription, written delivery, synthesis failure and retry. These are separate from live speech and phone results.

All 197 existing tests are retained. The health assertion now expects `1.0.0-rc.5.1` to distinguish the corrected runtime. Two new regressions check incomplete input, spoken slash commands, confidential data and replay. The earlier DNS receipts below confirm HTTP success and output tokens for both attempts. Only the second recorded the exact link rejection. Both reached their diagnostic generation caps. This does not establish truncation as the first failure cause. No attempt was discarded and no provider retest or validation change was warranted.

## RC5 optional activation and isolated tests · 22 December 2026

Two private configuration changes on the same tagged source passed health, webhook authentication, traffic, binding, secret-name and preservation checks. Each compared all 30 table fingerprints across the configuration change. The second disabled voice. Authorized deterministic commands set quiet hours and the daily cap. Interactive briefing and evening review completed. Emergency stop was set, verified and cleared with consent off and an empty queue. This verifies the switch without proving suppression of an in-flight notification.

The following production-account requests used synthetic input, isolated SQLite and the existing registry. The primary 503 was simulated. Secondary responses came from the real Cloudflare REST API. No fault was injected into production. Seven synthetic cases covering private context, attached records, history, purpose and extra clauses were rejected before secondary inference.

| Question | Provider ms | Input / output tokens | Reserved / reported neurons | Outcome |
|---|---:|---:|---:|---|
| How does DNS work? | 3031 | 76 / 80 | 26 / 18.41 | No accepted answer, first error detail unavailable |
| Same question, diagnostic | 5906 | 76 / 320 | 75 / 67.56 | Unverified link rejected |
| What is gravity? | 3240 | 75 / 206 | 108 / 44.19 | Answered once, contributor Workers AI |

The two English synthetic loops took 473 + 1070 ms and 1889 + 2709 ms for synthesis and recognition. At the seven-request account snapshot, analytics showed 347.78 neurons and 6.288 audio seconds, including the three inference receipts totaling 130.17 neurons. No production grants were used for these probes. The subscription API returned 403. Plan eligibility relies on the owner's Workers Free confirmation, model catalog, current published terms and successful metered requests. Never infer zero consumption from a delayed empty group.

Two additional regressions failed before the local correction. Afterward 197 tests, 18 offline routing fixtures, strict TypeScript, local migrations and Worker/D1 runtime verification passed. The simulated voice replay checks prior history isolation and one delivery. Real Telegram voice, human receipt and independent mobile operation remain separate acceptance gates.

## RC5 production smoke · 22 December 2026

Synthetic updates reached the deployed webhook and sent real replies to the authorized private chat. No phone-originated result is implied. Missing authentication returned 403. An authenticated empty update returned 200. An unlisted sender was acknowledged without a delivery. An authorized replay left one ledger row.

| Command | Webhook elapsed | Verified result |
|---|---:|---|
| `/capabilities` | 2864 ms | One reply part, replay acknowledged |
| `/tasks open` | 2051 ms | One reply part |
| `/briefing` | 3563 ms | One reply part |
| `/research confidential synthetic test` | 1999 ms | One reply part, no external reservation |

All four deliveries completed and cleared their staged reply. No owner message text was exported. The smoke used zero model or search reservations. It verifies the confidential search boundary and dispatch path. It does not score answer quality, live search completeness, outage recovery or human receipt. See [preservation results](DAY1.md).

**Day 3.** Node 24 verified the 192 existing cases plus three new scheduler and English voice integration cases, 18 offline fixtures, strict types and local Worker/D1 smoke. The scheduler tests use isolated SQLite, a fixed clock and intercepted sends. Voice tests use fixture audio and simulated transcription and synthesis. They do not establish live Telegram delivery or multilingual accuracy. See [actual local CPU inference](HYBRID.md) for the independent model results.

Managed-mode checks cover an occupied port, extra listeners, unavailable network information and an unexpected connection error. The product trial uses the original eight 0.5B questions, fixed scoring, digest and resource guards. Only a real run can pass the [feasibility gate](HYBRID.md).

For RC5 only the version expectations in `webhook.test.ts` and `reliability.test.ts` advance. Preserve the regression cases and the targeted research results. Do not mark previous successful hosted runs as RC5 CI.

On 21 December the local benchmark self-check covered missing and duplicate listeners, concurrent IPv4 and IPv6 exposure and an unrelated IPv6 service. Run `node scripts/local-feasibility.mjs --check` without Ollama or downloads. The 192 automated tests, strict TypeScript, 18 routing fixtures and local Worker/D1 smoke passed. No measured model result follows from the listener fixtures.

The closure branch passed 192 tests, 18 routing fixtures, typecheck and local Worker/D1 runtime. Added two reasoning regressions and extended the simulated secondary-provider outage with six more private inputs. Run `node scripts/local-feasibility.mjs --check` for offline scoring and listener fixtures. It cannot establish model performance. [Live retests](DAY1.md) · [Approved local trial procedure](HYBRID.md)

## Day 1 replay

Use Node 24.19.0 and the existing offline suite below. The two health/capability version assertions track RC4. The original behavior cases remain. See [evaluation record](DAY1.md). Run the synthetic live harness only with eligible private process credentials and fresh quota checks. The frozen groups are `final-core` and `final-comparisons`. Keep `final-variants` and `day1-variants` separate. Do not rescore them as unseen. The harness intercepts Telegram, uses isolated local ledgers and caps each invocation separately. Never use that isolation to bypass actual account limits. Keep raw outputs outside Git. For review, compare each link with the corresponding publisher section, tier, meter and qualifications. Preserve contradictory evidence and first attempts.

## Unreleased comparison patch

Use the RC2 local command sequence below on Node 24.19.0. On Windows set JARVIS_REHEARSAL_ROOT to a short private directory outside the Git checkout if deeply nested local Wrangler paths fail. Five cases in `tests/official-comparison.test.ts` cover missing evidence IDs, altered claims, plan conditions, raw passage selection and unrelated product rates. Current total 173 tests and 18 offline fixtures. The final guard was exercised in a separate interrupted comparison. Verify the remaining scope limitations with the owner. [Scoring and limitations](V1_ACCEPTANCE.md)

## RC3 acceptance

Use the same local commands as RC2. With eligible provider credentials in the process environment and available quota, run `node scripts/evaluate-live.mjs review heldout`. The frozen criteria are in `evaluation/phone-acceptance.json`. `heldout-financial` selects the isolated calculation. `official-comparison` runs the separate two-publisher challenge. Each run creates an ignored synthetic export. Report initial runs and retests separately. [Observed results](PHONE_ACCEPTANCE.md)

## RC2 acceptance

With Node 24 and installed project dependencies, run `npm run typecheck`, `npm test`, `npm run evaluate`, `npm run db:local`, `npm run test:runtime` and `node scripts/rehearse-upgrade.cjs`. All database tests use local synthetic state. To exercise real providers separately, load eligible Gemini and Tavily keys into the process environment and run `node scripts/evaluate-live.mjs review suite`. This uses local SQLite and an intercepted Telegram transport. One process permits at most 18 external requests. Results under `.wrangler/evaluations` include full synthetic replies, elapsed time and reported usage. Use a fresh label for each run. A case ID in place of `suite` selects one diagnostic retest.

For the three controlled benchmark cases, run `node --test --test-name-pattern="one transient 503|injected source instructions|one-time memory grants" tests/webhook.test.ts tests/reliability.test.ts`. Compare emitted responses with the acceptance criteria and report controlled passes separately. [Results and scoring](V1_FINAL.md)

## V1 RC1 · 8 December 2026

150 automated tests passed, including the 147 baseline cases. Two new fixtures cover message provenance and privacy revocation at exhaustion. A third drives linked profile recall, URL rejection, history exclusion, retry and restriction through the webhook. The existing release-version expectation was updated. Strict TypeScript, 18 offline routing cases, 18 local migrations and the compiled Worker/D1 smoke passed. For the populated interruption rehearsal, run `node scripts/rehearse-upgrade.cjs` after `npm ci`. On Windows set `JARVIS_REHEARSAL_ROOT` to a short writable local directory if workerd cannot open its state path. Each run creates an isolated synthetic database. No provider key is needed. [Rehearsal evidence and live test matrix](V1_RC1.md)

## Model resilience RC1 · 7 December 2026

147 automated tests and 18 offline routing fixtures passed on Node 24.19.0. The 136 baseline tests remain. Updated expectations cover the version, provider-neutral trace label, and waiting for the cooldown before `/continue` can recover. New fixtures cover HTTP failures, timeout, quota, output rejection, private context, revocation, provider choice, duplicate updates, arithmetic, interrupted work, populated migrations and optional integrations. The bundled workerd smoke runs an intercepted Gemini outage, verifies two reservations, replays the webhook and exercises local calculation while the provider is cooling. The suite includes existing deterministic scheduled and Calendar/voice checks. No live provider quality, cost or device results were collected. [Release evidence and limits](provider.md)

## Voice and Calendar RC1 · 6 December 2026

The original 127 tests remain. The version assertion follows 0.5.0-rc.1. New tests cover voice authentication, permissions, provider budgets, replay, synthesis failure, cross-owner OAuth proof, expired and revoked grants, timezone conversion, populated upgrades and the compound evening workflow. Local workerd exercises the OAuth callback, code exchange and planning using an intercepted Google transport. Node mocks accept a redirect value that workerd rejects. All new HTTP adapters use manual redirects and reject unsuccessful status codes. [Evidence by pass and live checks](VOICE_CALENDAR.md)

## RC1 verification · 6 December 2026

127 automated tests, 18 offline routing fixtures, strict TypeScript, local D1 migration and bundled Worker checks passed. The populated 0011 upgrade exercises migrations 0012–0013. Regression coverage includes parked jobs, dispatch limits, stop, focus and bounded maintenance. The scheduled research fixture now requires two daily searches to leave one available for interactive requests. Budget exhaustion reports `quota`. The Worker smoke intercepts external transports. [Results and live-test limitations](PROACTIVE.md)

## Proactive scheduling · 3 December 2026

The 118 automated tests include the previous 104 plus 14 scheduling, review, migration and workflow regressions. The bundled workerd test invokes a cron event twice and observes one message on the fixture transport. The 18 offline routing fixtures remain separate from answer quality. Production scheduling, CPU and handset delivery require authorized live checks. [Results by pass](PROACTIVE.md)

## Stabilization evidence · 2 December 2026

104 tests, 18 routing cases, strict TypeScript and local Worker/D1 passed. The local Wrangler rehearsal rolled back an interrupted 0006 migration and resumed through 0008. Two synthetic Gemini requests and 20 separately labelled local command turns have execution evidence. [Results and production acceptance sequence](STABILIZATION.md)

## 0.3.0 RC1 · 2 December 2026

The 101 tests include 14 new cases across profiles, imports, job policy, task management, scheduling and failure recovery. The 18 offline routing fixtures, typecheck, local migrations and real local workerd/D1 smoke passed. Two synthetic live scenarios used Gemini with simulated delivery. [Per-pass evidence, measured latency and tokens](V030_RC1.md)

## Phase 1 RC2 verification · 30 November 2026

87 tests and 18 routing fixtures passed. Strict typechecking, populated 0004 compatibility, local D1 migrations and the workerd smoke test passed. The dry-run bundle was 129.08 KiB (40.49 KiB gzip). [Independent review packet and live results](RC2_REPORT.md)

## Phase 1 RC1 verification · 30 November 2026

The final candidate passed 79 tests, all 18 offline routing fixtures, strict TypeScript checking and the workerd/local-D1 smoke test. Wrangler found no outstanding local migrations. The verification checkout used the existing pinned development tools. Bundle size measured 118.80 KiB, or 37.31 KiB gzip. Separate live evaluation used real providers and simulated Telegram. Human scores, production deployment parity and physical Android delivery remain open. [Per-case answers, timings and limitations](PHASE1_REPORT.md)

## Phase 0 verification · 30 November 2026

Verified application checkpoint 59f4212aca09aa5a8b9b2d008afa42dd40f94826 from a clean Git export using Windows, Node 24.19.0, npm 11.17.0 and the existing pinned tools. A fresh dependency installation was not part of this run. From an extracted release, npm ci installs the lockfile.

| Command | Result |
| --- | --- |
| npm run typecheck | Strict source checking passed. |
| npm test | 69 passed, zero failed or skipped. The 57 prior scenarios remain, with 12 new reliability tests. |
| npm run evaluate | 18/18 offline routing fixtures. No quality score. |
| npm run db:local | Five local migrations applied. Wrangler subsequently reported no pending migrations. |
| npm run test:runtime | Includes npm run bundle. The 113.93 KiB bundle (35.87 KiB gzip) passed in workerd with local D1 and intercepted provider/Telegram HTTP. |

The changed regression expectations count the additional synthesis pass for fresh and cached research and expect numbered Telegram segments on retry. The previous context-isolation and exactly-once-after-acknowledgement assertions remain. Additional coverage exercises capability reporting, trace events, fallback, twelve-part continuation, TTL changes, restrictions and privacy. A separate smoke check upgraded a populated 0004 fixture to 0005.

The package also exposes dev, db:remote and deploy. These are service or deployment commands rather than local verification. Named live evaluation is opt-in and consumes real account quotas. Provider success codes cannot establish factual quality. Preserve timeouts, fallbacks, token counts, actual call counts and separate human grades. [Live evidence and outstanding checks](AUDIT_REPORT.md) · [Evaluation rubric](../evaluation/README.md)

## Archived v0.2.0 release verification

**27 November 2026.** The local release passed 57 automated tests and all 18 offline evaluation cases. The packaged Worker ran under workerd with a local D1 binding. Telegram, Gemini and Tavily responses in these checks came from controlled fixtures. Live advice quality and production operation remain unverified.

## Reproduce the release checks

Use Node.js 24.x (24.12 or later) and run `npm ci` from the extracted project. The verification environment used Windows, Node.js 24.19.0, TypeScript 5.9.3 and Wrangler 4.167.0. The Worker has zero npm runtime dependencies.

| Check | Observed result |
| --- | --- |
| v0.1 baseline and regression | All 34 original tests passed before the upgrade. The four original test files in this release matched their SHA-256 hashes in the v0.1 archive. |
| `npm test` | 57 passed, zero failed or skipped. The original 34 and 23 additional tests ran against the upgraded code. |
| `npm run typecheck` | Strict TypeScript checking passed. |
| `npm run evaluate` | 18 of 18 cases matched expected routing behavior across all ten modes. Checked depth, escalation, research, ambiguity and clarification. No providers were called. |
| `npm run db:local` | Wrangler applied the three v0.2 migrations to the local v0.1 D1 database. A subsequent `npx wrangler d1 migrations list DB --local` showed no pending migrations. |
| `npm run test:runtime` | The dry-run bundle measured 92.49 KiB, or 29.24 KiB compressed. Miniflare ran that bundle under workerd against fresh local D1. An authenticated update produced a decision reply, a duplicate update avoided double processing, and a restricted record generated no inference request. Manual and automatic search each used one fixture call and the usage counter showed two. |

## What the additional tests establish

| Area | Evidence |
| --- | --- |
| Database upgrade and memory controls | A populated v0.1 SQLite fixture retained record IDs, text, opted-in history and the pending Telegram delivery cursor. Migrated records started with automatic sharing disabled. Owner and provider scoping, confirmation, relevance, edits and archival controlled attachment. Journal changes and feedback had separate authorization checks. A failed transaction rolled back the staged permission change. [Memory tests](../tests/memory-intelligence.test.ts) |
| Planning and alignment | Consequential decisions selected a second pass, routine choices stayed on a single pass and deliberate rest and family commitments received alignment guidance. Quick requests skipped the framework library. Longer workflows selected a bounded subset of guidance. [Routing tests](../tests/routing.test.ts) |
| Provider failure and privacy | Webhook tests exercised review failure and budget exhaustion, rejection of unexpected classifier output, automatic memory grants followed by revocation, and exclusion of memory-bearing turns from chat history. A retry after failed delivery reused the staged answer. [Partner workflow tests](../tests/partner.test.ts) |
| Research and citations | Fixed search results tested relevant passage selection, duplicate removal, source-linked citations, conflicting figures or conditions, and rejection of embedded citation markers. Private queries were rejected or reduced to recognized public terms. Cache tests covered owner isolation, size, expiry and explicit clearing. [Research tests](../tests/research-v2.test.ts) |

## Intelligence and live acceptance

The [evaluation cases](../evaluation/cases.json) include academic workload, business discounts, production migration and personal priorities. The [scoring guide and live runner](../evaluation/README.md) cover factual accuracy, alternatives, risk awareness, contextual relevance, actionability, uncertainty and resource efficiency. The automated checks establish whether the application selected the expected workflow, limited calls and enforced data permissions. Human scores for generated advice require actual answers.

During archived v0.2.0 verification, owner credentials were unavailable. No production Worker or webhook was deployed, no real Telegram message was delivered, and no authenticated Gemini or Tavily request was run. Live citation accuracy, model quality, latency, account-specific quotas, actual cost and Android operation with the setup computer off remain open. The [deployment guide](deployment.md#5-verify-on-android) provides the owner acceptance sequence and the [provider guide](provider.md) explains what to verify in each dashboard.
