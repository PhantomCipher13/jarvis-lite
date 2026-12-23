# JARVIS Lite handover for Gemini in Antigravity

## V1.1 independent development checkpoint

Start with [the engineering brief](PLATFORM.md) and [web contract](WEB.md). Use `feature/v1.1-independent-core` from the RC5.2 speech suspension handover `cebb56d8`. Local checkpoints are `83d7c1f8` (execution), `143810f6` (private API), `76697afc` (deterministic intelligence) and `3c883d90` (client and browser validation). Preserve release tags. The V1.1 work has no production authorization. Start frontend changes on a separate branch from this handover.

## Existing deployment, unchanged during V1.1

Production uses [v1.0.0-rc.5.2](https://github.com/PhantomCipher13/jarvis-lite/tree/v1.0.0-rc.5.2), commit `7273bd21b964888ad11b4d81b9f5fb19e2f26d36` from `fix/rc5-2-voice-intake`. Both [hosted check 1](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/51113654134) and [hosted check 2](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/51113654613) passed. The annotated tag is immutable. Start maintenance on a new branch from that tag. This handover branch contains documentation only. CI has no deployment step.

## Active restricted release · 23 December 2026

**Speech suspended.** The supervised note failed with `[V-OGG]`. The operator disabled speech on the existing RC5.2 source and retained owner consent. Preserve `VOICE_ENABLED=0` through maintenance. Text remains available. See the [diagnosis](VOICE_CALENDAR.md) before any further test.

**Rollout evidence.** The runtime reported RC5.2 at full traffic. The Telegram webhook matched and the queue was clear. A request without credentials received HTTP 403 and an authenticated empty update received HTTP 200. Fingerprints across 30 application tables matched before and after rollout. The migration ledger remained at 0018. No D1 restore or migration occurred. The recovery bookmark and deployment identifiers stay in the private operator record.

**Current configuration.** One Worker and one D1 database at schema 0018 serve the existing Telegram webhook. Gemini is primary. Workers AI remains the consent-gated public fallback. Tavily handles bounded research. Speech and Calendar are off. Quarter-hour dispatch and daily cleanup remain installed. The notification limit is two per UTC day with 23:00–07:00 quiet hours in Asia/Kolkata. The one-time reminder has no active recurrence.

**Maintenance.** Use the setup and verification steps below. Verify the active version, no-store health header, migration list, pending queue, billing eligibility, shared usage and rollback version against the private operator record. Always reconstruct the approved tag with private bindings. Do not deploy the public placeholder. Compare existing row fingerprints before and after each configuration change. Record expected test deliveries separately. Keep backups, credentials, webhook details and recovery instructions outside public Git. No routine upgrade requires restoring an older database.

**Troubleshooting.** Use [Telegram controls](TELEGRAM.md) and [phone acceptance](PHONE_ACCEPTANCE.md). Compare reported provider usage to [billing and privacy gates](SECURITY.md). For missing speech check owner mode, valid Ogg Opus, duration, size, shared headroom and written delivery before retrying. Never replay a delivery with an uncertain outcome. For a failed release use the privately recorded owner-approved Worker target and recheck the scheduler, bindings, secrets, webhook and preserved records. The old cleanup-only target below is historical. Fresh changes require new authorization.

**Freeze.** Keep [the hybrid work](HYBRID.md) dormant. Preserve both rejected local models and the prior evidence. No calendar expansion or new model work is part of this release. The 90% completion requirement remains in force. Existing research and intelligence limitations are unresolved. Follow [the test evidence](TESTING.md) and keep device acceptance separate.

## Historical release preparation

## RC5.1 voice patch · feature freeze

The [handover branch](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/51103506464) at `fb4c070c` and [prefix branch](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/51103504889) at `52563134` passed hosted CI. Preserve both and RC1–RC5. Use `fix/rc5-voice-acceptance` for the `v1.0.0-rc.5.1` candidate. This patch adds an empty-input guard and an identifiable runtime header. It leaves the DB, provider registry, scheduler, citation checks and budgets intact. Tag only after local verification. Verify the remote tag resolves to the branch SHA and check Actions on that SHA.

1. For a local checkout use Node 24.19.0 and `npm ci`. Run `npm run typecheck`, `npm test`, `npm run evaluate`, `npm run db:local` and `npm run test:runtime` in isolated staging. Keep secrets out of source, test fixtures and CI. See [test evidence](TESTING.md).
2. From the private operator workspace verify Wrangler identity with `wrangler whoami` and refresh with `wrangler login` if required. Keep all output private. Confirm the live Worker, traffic, prior configuration, intended DB, schema 0018, no pending deliveries, usage and recovery bookmark. Record the live version in the private release record. Do not restore D1.
3. Follow the deployment procedure below with the **patch** tag and message. The public configuration defaults would disable working features. From clean tag blobs substitute the existing D1 binding and preserve the AI binding, Gemini primary, Workers AI secondary, proactive settings and both triggers listed below. Preserve the secret names and use `--keep-vars`. No migrations. Require exact SHA approval before deployment. The owner must also approve enabling speech. Never enable it on the old code.
4. Verify the patch health header, 100% traffic, real webhook, D1 fingerprints, grants, quiet settings and budgets. For an approved speech trial set `VOICE_ENABLED=1` only on the corrected runtime. Require [private Telegram consent and acceptance](VOICE_CALENDAR.md). On a mandatory failure return only to the freshly verified pre-patch Worker with fallback and dispatch intact and voice off. Recheck triggers and data. The earlier cleanup-only target below pertains solely to the earlier optional activation.
5. Preserve the [local trial evidence and hybrid design](HYBRID.md). Both models failed acceptance. Do not run a local service, add routing or share production records. Retain the original 11/17 and 12/21 scores. General intelligence and comparative publisher coverage remain release blockers.

The original supervised reminder has a terminal sent occurrence with one attempt and one dispatch. The queue is empty. The owner confirmed receipt. No new schedule is required. Record independent mobile data and laptop power conditions separately.

## Current configuration after optional trials · 22 December 2026

The owner completed both Telegram opt-ins. D1 confirmed fallback permission, notification permission, the quiet period and the two-per-day ceiling. The operator queued one synthetic reminder with a 16:52 IST due time for the 17:00 trigger. The owner reported the exact reminder text on the phone. No recurring entry was created. Do not repeat the trial to obtain evidence. Inspect the existing occurrence and confirm the device conditions separately.

**Restricted RC5, schema 0018.** The live source is still `ef0d32f90e08d4bb07a5eead28c3c4dfca10f02a`. The later `fix/rc5-voice-prefix` branch is a separate local candidate. Compare exact SHA and private configuration before changes. The original RC5 record below documents the earlier cleanup-only deployment.

| Area | Verified operator configuration | Required control |
|---|---|---|
| Inference | Gemini primary, `AI` binding, `SECONDARY_INFERENCE=workers-ai`, `WORKERS_INFERENCE_ENABLED=1` | Check `/providers` and private owner opt-in. Only the closed public envelope is eligible. Never induce production downtime. |
| Dispatch | `PROACTIVE_PAUSED=0`, `*/15 * * * *` plus cleanup `17 3 * * *` | Check `/notifications`, `/proactive`, `/schedules` and `/planning`. Asia/Kolkata, quiet 23:00–07:00, cap two per UTC day. One authorized occurrence only. |
| Voice | `VOICE_ENABLED=0` | Keep disabled until corrected code is published, tested and explicitly approved. Do not use the intermediate voice-enabled deployment for recovery. |
| Calendar and local models | `CALENDAR_ENABLED=0`, no device routing | Manual commitments only. Preserve both prior CPU trials. |

**Operator recovery.** Read the latest private activation record. The optional-trial rollback target is the verified cleanup-only RC5 configuration. Use the recorded prior version, never an inferred previous entry from the deployments list. A Worker rollback cannot revoke D1 grants or cancel schedules. Inspect and stop pending dispatch first if needed. Verify that both the AI binding and the quarter-hour trigger are absent on full rollback. If the trigger persists, reconcile against the authorized private cleanup-only configuration. Check webhook, D1 identity and preservation, secret names and traffic after propagation. Never restore or overwrite D1. See [Cloudflare cron propagation](https://developers.cloudflare.com/workers/configuration/cron-triggers/).

**Next maintainer.** Verify the exact branch and hosted CI independently. See [measurements](TESTING.md), [the voice issue](VOICE_CALENDAR.md), [trial controls](PROACTIVE.md) and [mobile procedure](PHONE_ACCEPTANCE.md). The 90% general intelligence criterion remains unmet. Do not mark stable.

## Original RC5 activation · 22 December 2026

**Restricted RC5 is live.** The annotated tag `v1.0.0-rc.5` and `release/v1-rc5` resolve to `ef0d32f90e08d4bb07a5eead28c3c4dfca10f02a`. See [release evidence](DAY1.md) and [phone checks](PHONE_ACCEPTANCE.md). The Day 3 branch `feature/day3-local-acceptance` is published at `3a6f7fe5173d1bf73de72a84460e57b2f3bacee1` with [successful CI](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/51039401219). It changes tests, local scripts and documentation only. Preserve both [local model results](HYBRID.md) and keep the server stopped.

The existing owner-only Telegram Worker uses D1, Gemini and Tavily. Search coverage is partial. Workers AI fallback, voice, Calendar and proactive dispatch are off. Only the cleanup trigger runs at 03:17 UTC. No adapter or laptop is required by the Worker. Owner confirmation of independent mobile operation is outstanding.

### Maintenance and deployment

1. Use Node 24.19.0. Check `git status -sb`, `git rev-parse 'v1.0.0-rc.5^{}'`, `git ls-remote origin 'refs/tags/v1.0.0-rc.5*' refs/heads/release/v1-rc5` and Actions for the exact SHA. Preserve tags and use a new branch for changes. Follow [verification](TESTING.md) before requesting another release.
2. Use the private operator workspace. Confirm Wrangler authentication against the original account. Inspect `wrangler deployments list --json`, the active version's DB binding, variable values, secret names, enabled schedules, free-plan headroom, D1 migration names through 0018 and delivery backlog privately. Verify the exact registered Telegram webhook with zero pending updates. Do not put bot URLs, login output or owner records in a ticket.
3. Before any approved change capture a new `wrangler d1 time-travel info DB --json` bookmark and ordered in-database preservation fingerprints privately. Check for expiring records before owner smoke. Stage each blob from the approved commit in an isolated directory. Replace only the public zero UUID with the existing D1 binding. Compare every other byte and refuse additional files. Use the locked Wrangler CLI and private logs. No migration for RC5.
4. Run `wrangler deploy --dry-run --keep-vars`. Require explicit approval of the SHA, any configuration delta and rollback version. Recheck the prior version immediately before `wrangler deploy --keep-vars --message "Restricted RC5 trial ef0d32f9"`. Never repeat a timed-out upload without consulting the active deployment. Poll the no-store health header and active percentage through propagation. Confirm both match before owner traffic.
5. Compare all original fingerprints and settings before and after deterministic smoke. Exclude only identified test delivery rows. Reconcile new legitimate writes privately. Check the webhook secret gate, unlisted sender, authorized delivery, duplicate update and empty queue. Record only timing, state and counts.

### Recovery and troubleshooting

- For persistent wrong headers, authorization failure or binding drift, stop trials. Read the prior version from the private preflight record and verify it against the specific owner-approved rollback ID. From the same private target use `wrangler rollback <approved-version-id> --message "Mandatory verification failed"`. Verify 100% traffic, health, triggers, secrets, owner access, ledger and fingerprints again. Keep secondary inference off on RC3. Reconcile outstanding work before retrying. Never restore D1 or undo newer owner writes with a Worker rollback. [Cloudflare rollback behavior](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)
- A webhook 403 without a secret is expected. If authorized requests fail, compare the registration and installed secret names privately. For a stuck reply check lease, cursor and state before retrying. Never replay an ambiguous external action. For rate limits, check `/usage` and `/providers`, wait for cooldown and use deterministic commands. For partial research, retain the missing publisher or plan as unresolved and narrow the question. Do not alter citation checks.
- Check `/proactive`, `/notifications` and `/schedules` before any dispatch change. Stop with `/proactive stop` and `/notifications off`. Revoke individual grants with `/providers off` and `/voice off`. Verify the operator flags, binding and trigger set after rollback. The [security gates](SECURITY.md) and [phone checklist](PHONE_ACCEPTANCE.md) govern opt-in trials.

## Earlier checkpoints in chronological context

**Local feasibility outcome.** Qwen2.5 0.5B ran on CPU and failed the existing quality gate. See [measured results](HYBRID.md). Preserve the failed attempt and the complete run. Do not connect this model to the Worker or owner records. RC5 remains a separate release branch with no local service dependency. Confirm publication and hosted CI independently before requesting deployment approval.

Use `release/v1-rc5` for the combined candidate, separate from V1.1 local development. RC4 is preserved. RC3 was the last observed live runtime. Follow [the exact release checks](DAY1.md). Local inference trials provide no production access or deployment approval.

21 December update. Use branch `fix/v1-local-preflight` for the local benchmark because it inspects both TCP address families. The Worker source matches `da2c0cb3`. Preserve the original RC4 SHA for its separate release decision. The [closure retest](DAY1.md) already covers the five diagnostic cases. No approval or live result is implied by the [benchmark fixtures](TESTING.md).

Start with [closure results](DAY1.md). RC4 at `6ca7f04b` and the reasoning follow-up at `6f6970f` are distinct. Publish and verify the approved SHA. Keep Workers AI off RC3. The [local benchmark](HYBRID.md) is ready for an approved trial. No local adapter or companion was implemented. Preserve the existing rollback version and D1 data.

## 20 December 2026 · local RC4 candidate

Read [Day 1](DAY1.md) before older records. Compare branch `fix/v1-bounded-comparisons` to `v1.0.0-rc.3`. The live-provider run used 4ac391e. The subsequent scope correction has offline evidence only. Hold release for hosted verification, fresh operator checks and explicit owner decisions. Preserve the restricted fallback and freeze new features during acceptance. [Next assignment](HYBRID.md).

## 14 December 2026 · previous checkpoint

Start with [RC3 production and patch evidence](V1_ACCEPTANCE.md), then [testing](TESTING.md). The live tag is `v1.0.0-rc.3` at `31d92fdc`. Review `git diff v1.0.0-rc.3...HEAD` on `fix/v1-comparison-acceptance`. The package version is intentionally unchanged during review. A health header alone cannot identify the patch. Match the deployed version metadata to the private rollout record.

Keep the original twelve, the failed challenge and four new comparisons distinct. Review the partial recovery case and obtain a fresh owner score before considering a release. Check the missing subscription terms against the publisher's actual conditions. No new migration. Confirm owner results on [Android](TELEGRAM.md) before any stable tag. Keep optional switches off unless approved independently. Older reports below describe previous checkpoints.

## 13 December 2026

Start at `fix/v1-phone-acceptance`, runtime commit `993f8b3`. RC1 is live. GitHub CI has verified both RC2 refs. Confirm the owner’s intended deployment SHA before changing production. Read [phone findings and scorecard](PHONE_ACCEPTANCE.md), then run [verification](TESTING.md). The remaining engineering issue is incomplete two-publisher synthesis. Preserve failed attempts, model and search budgets, and the source-validation boundary. The operational gates are account reauthentication, fresh preflight, owner approvals and an observed laptop-off check.

## Current handover · 12 December 2026

Production runs `9232a6ba` on the text-only RC1 configuration with schema 0018. The reliability candidate is on `fix/v1-final-reliability`. Start with `git status`, `git show v1.0.0-rc.2` and the verification commands in TESTING. Read the first-attempt and final benchmark results before changing routing, privacy or research. The next operator action is owner review and explicit authorization of the exact candidate SHA. Refresh recovery, migration ledger and free-tier headroom before a Worker-only upgrade. Android acceptance and each optional integration need their own evidence. [Current results and release gates](V1_FINAL.md)

## V1.0 release candidate · 8 December 2026

Continue from `release/v1.0.0-rc1`, annotated tag `v1.0.0-rc.1`. The source includes the previously published documentation checkpoint. Work now concerns authenticated preflight, production acceptance, and owner-observed Android testing. Preserve private recovery evidence outside the repository. The 7 December snapshot is historical. The command reference and release report supersede earlier instructions for promotion. [Integration report](V1_RC1.md) · [Telegram commands](TELEGRAM.md)

## Public distribution · 8 December 2026

GitHub serves the public MIT repository at [PhantomCipher13/jarvis-lite](https://github.com/PhantomCipher13/jarvis-lite). At inspection, the default branch was `feature/v0.5.0-voice-calendar`. The newer hosted tag `v0.6.0-rc.1` points to `f9eacef1b1256d219d48e0c42406d0e3ed75a9b4` with a successful Actions run. The GitHub Releases list was empty. The public documentation branch packages the tagged runtime. Verify the source archive against its accompanying SHA-256 file.

Push `docs/v0.6-public-distribution`, then open a pull request to the default branch. Review the four v0.6 implementation commits alongside the documentation changes. A regular merge preserves the original commit identities. For the About description use “Self-hosted Telegram assistant with permission-scoped memory, task planning and source-linked research on Cloudflare Workers and D1.” Suggested topics are `telegram-bot`, `cloudflare-workers`, `cloudflare-d1` and `typescript`.

## Model resilience RC1 · 7 December 2026

Continue from `feature/v0.6.0-model-resilience`, tag `v0.6.0-rc.1`. Pass A is `a39cd0e1`, B is `17aa5d54`, and C is `4c8a7cb8`. The final tag includes the integrated verification. The secondary provider ships off. The owner retains responsibility for remote publication. The local Git tracking ref for the v0.5.0 branch matches its release commit. Live remote refs, hosted CI, current account eligibility and live secondary answer quality remain unverified. [Evidence and rollout instructions](provider.md)

## Voice and Calendar RC1 · 6 December 2026

Continue on feature/v0.5.0-voice-calendar. Pass A is 897f4631 and Pass B is 48576305. The annotated v0.5.0-rc.1 tag identifies the unified release. The owner will publish the branch and tag. The configured GitHub origin returned “Repository not found” in the owner's session. Hosted CI and live provider acceptance are outstanding. [Operator setup, acceptance checks and rollback](VOICE_CALENDAR.md)

## Proactive candidate · 6 December 2026

Continue on feature/v0.4.0-proactive. The verified base is v0.3.0-rc.1-stabilized. GitHub origin and a read-only CI workflow are configured locally. Remote publication and hosted run status are outstanding. Pass C is preserved at cc8eda8934a4f99f3da805d342b0c2df434df5bc. The annotated v0.4.0-rc.1 tag identifies the completed Pass D checkpoint. Verify the remote checkpoint and hosted CI, then obtain owner acceptance before starting v0.5.0. [Checkpoints, evidence and rollback](PROACTIVE.md)

## Current stabilization handoff

Use the candidate on fix/v0.3.0-release-stabilization. Fresh production inspection found schema 0004. The pending sequence is 0005, 0006, 0007 and 0008. The earlier RC2-only instructions below describe a historical checkpoint. [Exact upgrade, rollback and Android checks](STABILIZATION.md)

Open the directory containing this project's package.json and AGENTS.md as the repository root. The private deployment workspace is separate from this source repository.

| Reference | Meaning |
| --- | --- |
| main at 0fa551ff7c62cfc65d20d6b2466c6e1b36fddd1a | Preserved v0.2.0 release baseline. |
| fix/v0.2.1-intelligence-reliability at 59f4212aca09aa5a8b9b2d008afa42dd40f94826 | Exact application, test and migration snapshot captured on entry to the audit. |
| audit/phase-0-baseline | The candidate above plus Phase 0 documentation. Use git rev-parse HEAD for the checkpoint. A Git-generated ZIP also embeds the commit ID in its archive comment. |

The archived Phase 1 RC1 is on fix/phase1-intelligence-rc. Verify the commit using git rev-parse HEAD or the Git archive comment. The 12 synthetic questions and reference checks were frozen at 278b903. See the [implementation and live results](PHASE1_REPORT.md) and [module interfaces](ARCHITECTURE.md). The original paid-to-free, decimal and compound-list defects now have regressions. The remaining priority is the unanswered numeric D1 lookup and overconfident commercial advice. The next implementation or rollout requires a separate owner decision.

## 0.3.0 RC1 local handover

Use feature/v0.3.0-executive for independent review. Pass A and Pass B are separate verified commits. The final ZIP embeds the Pass C commit. Keep v0.2.1-rc2 available independently. Verify the ledger against the exact release migration directory, since an older private deployment checkout can report no pending migrations even when the candidate contains additional files. [Release report and limitations](V030_RC1.md)

## RC2 operator handoff

The new candidate is on fix/phase1-rc2-stabilization, based on RC1 at 3618903. Five fresh cases were frozen at 9c81b15. Read the [RC2 report](RC2_REPORT.md) and inspect the separate synthetic evaluation JSON before authorizing deployment. No production recovery bookmark has been obtained for this candidate.

1. **Read-only preflight.** In the private deployment workspace, authenticate locally with the pinned Wrangler CLI if needed. Keep tokens, database identity and identifiers private. Verify Workers Free in the dashboard, check that the existing D1 binding points to the intended database, and that the source template placeholder is absent from the private config. Run `npx wrangler deployments list` and `npx wrangler d1 migrations list DB --remote`. The last recorded production schema is 0004. A fresh ledger determines whether 0005 is pending.
2. **Recovery checkpoint.** Before any write, save the active Worker version ID, traffic allocation, binding, pending migration names, UTC time and the output of `npx wrangler d1 time-travel info DB` privately. Confirm the bookmark is usable. Pause intake and drain pending deliveries. Record the checkpoint in the operator workspace. The Git commit or local ZIP alone cannot restore production data.
3. **Deployment after explicit owner approval.** Stage the exact verified source with the existing private configuration and secrets. Compare migration files with the candidate. If 0005 alone is pending, run `npx wrangler d1 migrations apply DB --remote`. Stop on unexpected migrations or schema drift. Re-list the ledger, then deploy the verified Worker with `npx wrangler deploy`. Check the active version and existing webhook destination. Keep the current webhook if it already matches.
4. **Acceptance on Android.** Power the laptop off, use mobile data and send /capabilities from the authorized private chat. Send a four-section /plan, resume it with /continue, then ask the compound D1 question. Compare its number and units with the publisher and check /usage. Record the UTC time and observed replies privately. Use a separate non-owner chat to verify denial without disclosing private data. [Phone acceptance checklist](deployment.md#5-verify-on-android)
5. **Rollback after a future rollout.** Pause intake, drain or reconcile staged deliveries and check their format/cursor. Roll back traffic to the recorded Worker version using the dashboard or `npx wrangler rollback <recorded-version-id>`. Keep the additive schema when compatible. Reconcile pending plans, retention and legacy reply formats before reopening the old Worker. Only restore D1 to the saved bookmark with explicit authorization because later writes can be lost. Recheck authorized /status, an unauthorized sender and duplicate delivery. [D1 recovery](https://developers.cloudflare.com/d1/reference/time-travel/) · [Worker rollback](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)

## Recovery and operator handoff

This checkpoint requires no production rollback. To reproduce the deployed-era release locally, use a separate checkout of main at the v0.2.0 hash above. Keep uncommitted operator settings and the existing instance separate.

Before any future deployment, confirm the Cloudflare account, current active Worker version, existing D1 binding and migration ledger. Record the active version and D1 recovery bookmark privately. Drain pending deliveries before switching versions. Apply 0005 only to the existing database when authorized. Verify the version, authenticated delivery, owner isolation, context retention and a research answer afterward.

If a future rollout fails, pause traffic and inspect pending delivery formats before rolling the Worker back to the privately recorded prior version. v0.2.0 does not interpret new plan rows, shorter retention or numbered-reply cursors. Handle these states before reopening traffic. Retain additive schema when safe. D1 Time Travel can replace later writes, so data restoration requires a matching recovery point and explicit operator authorization. Never overwrite history or release tags to roll back.
