# Day 1 cloud release decision · 20 December 2026

## Production activation · 22 December 2026

The owner confirmed Workers Free, an unbilled Gemini project and disabled Tavily pay-as-you-go. The exact RC5 tag below replaced RC3 on the existing Worker with 100% traffic. The recovery bookmark and prior version are retained privately. No migration, database restore, new infrastructure, paid change or optional activation occurred.

Two immediate version probes differed during propagation. Normal and uncached reads then returned HTTP 200 with `1.0.0-rc.5` and `no-store`. Two complete post-deployment checks passed, with health at 751 and 580 ms. The webhook matched and had no pending updates. All 18 migrations, 30 original table fingerprints, five secret names and the configuration matched before and after smoke, excluding exactly four new delivery records. No rollback was needed.

The [live smoke](TESTING.md) verified delivery handling. The [phone test](PHONE_ACCEPTANCE.md) and optional integrations remain unverified. Keep the release restricted. Historical 11/17 and 12/21 completion scores and the partial billing and capacity retests below remain in force. Do not promote to stable without passing the original acceptance criteria and obtaining explicit approval.

## Day 3 release handover · 22 December

RC5 branch `release/v1-rc5` and annotated tag `v1.0.0-rc.5` resolved to `ef0d32f90e08d4bb07a5eead28c3c4dfca10f02a`. Both [hosted checks](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/51032676612) and the [second push run](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/51032804868) passed. The [prior local feasibility branch](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/51032786364) passed separately. Keep the Day 3 benchmark and test branch outside the RC5 rollout.

Preflight saw RC3 at 100%, the intended D1 binding, schema 0018, five required secrets, cleanup-only schedule, optional features off and a matching empty Telegram queue. Private recovery and preservation evidence covers 30 tables. Worker authentication rejected an unauthenticated request and accepted the authenticated empty update. The RC5 dry run passed. Subscription API access was denied. Reconfirm account and project eligibility, exact owner approval and the active version before any rollout. No migration is required. Hold advanced comparative research to its documented scope.

## RC5 candidate · 21 December

The remote RC4 annotated tag resolves to `6ca7f04b`. Hosted checks succeeded for [RC4](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/50822568755), [reasoning](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/50822470550) and [local preflight](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/50822525511). Verify RC5 independently. The candidate advances version reporting only from the preflight checkpoint. No new D1 migration or paid service. Keep the production secondary, proactive dispatch, Calendar and voice disabled. Do not deploy the public placeholder configuration.

The research limitations and observed scores below still apply. Keep the original tag immutable. Confirm hosted results at the candidate SHA and request owner authorization for that exact commit. Refresh the active RC3 version, existing binding, account eligibility, D1 preservation and recovery bookmark before any approved trial. Use only the owner-approved Worker rollback target if required. Never restore D1 as part of a code rollback.

## Closure retest · restricted trial pending

Local RC4 `6ca7f04b` matches its tag. The exact branch and tag were absent on the remote and there was no push workflow for this SHA at the closure check. RC3 still reported healthy and the Telegram queue was empty. Wrangler authentication failed. Preserve the release gates below.

The original 11/17 and 12/21 scores stand. The retest used five previously seen prompts with the local handler, synthetic data, intercepted Telegram and isolated SQLite. Engineering review graded each case. No production request or owner score is represented.

| Source | Case | ms | Review |
|---|---|---:|---|
| Tagged RC4 | Billing | 3446 | Partial. Correct units and account link. No fixed prepayment claim. Additional payment setup was omitted. |
| Tagged RC4 | Capacity | 3733 | Partial. D1 excerpt only. Disclosed missing Supabase evidence and did not repeat the obsolete trigger. |
| Tagged RC4 | Pricing | 8649 | Complete for the cited Gemini model and Tavily search endpoints. |
| Follow-up 6f6970f | Logic | 48 | Complete. Both premises and the supported conclusion without model inference. |
| Follow-up 6f6970f | Strategy | 10613 | Complete. Feasible allocation and tradeoff in 65 words without unsupported payment timing. |

Ten successful live HTTP requests included six basic Tavily extractions and four Gemini calls. Gemini reported 2168 input and 268 output tokens. No paid service or Workers AI request was used. The account meter remained at 43/1000, zero pay-as-you-go. Actual incremental credits remain unresolved. The median across these five separate retests was 3733 ms. No claims of overall score improvement.

The follow-up is on `fix/v1-rc4-reasoning`, outside the RC4 tag. The package version is unchanged. Verify source by SHA. The narrow English proof rule requires matching nouns and predicates. Other deductions continue through normal routing. Payment phrase checks cover common unsupported timing claims and cannot validate arbitrary prose. No database change. Separate authorization is necessary to deploy the follow-up.

**Hold stable release.** The RC4 candidate is local. Production still answered as RC3. Consider only a restricted research trial after the gates below. Treat comparisons as leads requiring a publisher check. No general guarantee of freshness or complete cross-product coverage.

## Checkpoints

- Production tag `v1.0.0-rc.3` resolves to `31d92fdc`. Public health returned 200 twice with RC3 and the existing Telegram webhook had zero pending updates. The last authenticated rollout recorded schema 0018, preserved table fingerprints, Gemini and Tavily, with secondary inference, Calendar, voice and proactive dispatch off. [Prior evidence](V1_ACCEPTANCE.md). Expired Wrangler access prevented a fresh account, ledger, owner-record, secret, rollback and account-wide allowance check. No production writes.
- Remote `fix/v1-comparison-acceptance` at `c5544981` had [successful CI](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/49292194147). Later comparison work was present locally and matched the tested intermediate source. Preserved as `07c22fc` with 179 tests. `4ac391e` added official extraction, scenario isolation and stricter secondary routing with 188 tests. `c840044` rejects specific stale extracts and retained claims. Publication and hosted verification of the final candidate remain outstanding.
- Node 24.19.0 passed strict TypeScript, 190 automated tests, 18 routing fixtures, local migrations, compiled Worker/D1 smoke and populated recovery rehearsal. Original 173 retained. Only release version expectations changed. Rehearsal interrupted 0006 after 0005 and resumed through 0018, preserving rows, continuation and cursor. No production migration, dependency, billing or daily budget change.

## Synthetic acceptance with live providers

Historical results remain 11/12, 11/13 and 12/17. December 14 diagnostics also returned HTTP successes without reliable publisher coverage. Clipped or unrelated tables, insufficient plan context, invalid selection and generic pages left gaps. Two retrieval reservations and one synthesis can consume the entire interactive call budget. Retaining sources preserves work but cannot supply facts absent from the snapshot.

The following is reviewer scoring of the first Day 1 runs at `4ac391e`, before the stale-term correction. Telegram was intercepted. The local handler used isolated SQLite and live Gemini and Tavily. A material false extra claim fails an answer even if the main conclusion is correct. Partial includes an unsupported assumption or missing scope. No owner score, production execution or post-fix live score is implied.

| Group | Complete | Partial | Incorrect | Provider error | Median / max ms | Gemini / Extract | Reported input / output tokens |
|---|---:|---:|---:|---:|---:|---:|---:|
| Frozen 12 + 5 | 11 | 2 | 4 | 0 | 2224 / 7568 | 12 / 11 | 7723 / 934 |
| Earlier variants | 1 | 1 | 0 | 0 | 1802.5 / 2048 | 2 / 4 | 1029 / 68 |
| New Day 1 variants | 0 | 1 | 0 | 1 | 2145 / 3688 | 2 / 2 | 248 / 16 |
| Overall | 12 | 4 | 4 | 1 | 2088 / 7568 | 16 / 17 | 9000 / 1018 |

- The frozen suite missed 16/17. Ten core answers passed. Logic got the vault conclusion right but asserted an exclusive gate. Strategy fit 77 words but assumed receivable timing. Exact arithmetic, break-even, synthetic recall, D1 limits, compound response, buffered plan, replan, reopened tasks, job approval with exactly one persisted addition after replay and two-call critical review passed.
- Of five added comparisons, recovery passed. A simulated first Gemini 503 was followed by live synthesis using retained sources with no repeated retrieval. GitHub Pages restrictions were cited but repository policy remained unresolved. Explicit hosting succeeded on the earlier variant. Free allowances returned excerpts only. The new storage prompt missed Supabase. Its companion scenario received a real Gemini 429. No retry to raise the score.
- All 22 displayed source entries across final replies pointed to the intended publisher pages. On a current-page scope check 19/22 supported the associated claims, counting repeated links and excerpt-only entries. Two Google entries omitted variable purchase minimums and one Supabase entry gave a stale disk size and trigger. The critical distinctions are [Google billing](https://ai.google.dev/gemini-api/docs/billing) versus [model pricing](https://ai.google.dev/gemini-api/docs/pricing), and [organization quota versus disk pressure](https://supabase.com/docs/guides/platform/database-size). The correction narrows account linkage, requires the Free section and organization scope, and rejects known old terms even on continuation. Changed layouts can still cause partial answers. [Research contract](research.md).
- 32 real HTTP 200 responses, one 429, zero network transport failures. The injected 503 was separate. No Workers AI calls in this run. Three prior diagnostic Extract calls reported two credits combined. The account meter showed 43/1000 with zero pay-as-you-go usage in both reads. The benchmark credit delta is unresolved. Do not infer zero cost from the unchanged meter. Separate local sessions together exceeded a single owner's normal ten daily lookup slots. No daily limits were raised.

## Operator gates

1. Publish the reviewed branch. Verify exact remote SHA and hosted CI before promotion. Confirm the current Cloudflare account, Workers Free, existing binding, current single active version, scheduled triggers, secret names, recovery bookmark, 0018 ledger and aggregate owner preservation privately. Verify the deployed Gemini key association from provisioning records and the unbilled project. Check Tavily billing and remaining headroom. A secret name alone cannot prove project identity.
2. Request exact commit approval and approval for Worker-only rollback to the refreshed healthy version. Stage only that clean source with the existing private configuration and retained secrets. Never deploy the public placeholder binding. Dry-run and compare settings. No migration, database restore or new service. Keep optional capabilities disabled. Only then deploy to the existing Worker.
3. Check rollout percentage, version, health, webhook, rejected unauthorized requests, one synthetic authorized update with duplicate replay and the preserved D1 aggregates. Verify personal records privately. Follow [Android acceptance and nightly planning](TELEGRAM.md). Test a scoped official D1 question, an interrupted public plan, `/providers` and `/usage`. Preserve expired jobs. Use a new harmless proposal only by choice. On mandatory failure stop writes, use the approved Worker rollback with the same private configuration and repeat the checks. Keep newer D1 records.
4. Before separate fallback approval recheck current Workers Free eligibility, pinned model and shared remaining neurons. Prior isolated probes used 114.67 neurons across six requests. This is historical only. Verify approved recovery on synthetic public input outside production before enabling the binding and consent. Never induce failures on live traffic. [Provider controls](provider.md).
5. Hold promotion pending owner review of the restricted research scope and evidence. Retest with a bounded fresh set after quota recovery. Keep the [local and hybrid plan](HYBRID.md) separate until authorized.
