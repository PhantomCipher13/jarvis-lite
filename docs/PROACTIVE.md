# Proactive scheduling

## RC5 supervised one-time trial

The later owner Telegram grants were verified. One approved reminder was scheduled and the owner confirmed receipt. The synthetic policy test used the deployed source in isolated SQLite with an intercepted Telegram transport. It verified 22:59, 23:00, 06:59 and 07:00 boundaries, one delayed notification, overlap and duplicate protection, pending cancellation, stop and resume, and suppression of the third dispatch. Do not count simulated suppression as a live quiet-hours or quota test.

**Operator update.** Quarter-hour dispatch is installed on RC5. Asia/Kolkata, 23:00–07:00 quiet hours and a maximum of two per UTC day were verified. The live emergency stop changed state and was reset with no active entries. The interactive morning briefing and evening review were delivered through authorized synthetic webhook commands. No owner notification opt-in or schedule existed at that checkpoint. Do not infer delivery, suppression, cancellation or duplicate prevention from these settings alone. Check consent and the active list before continuing. Never replay an uncertain dispatch.

Before a supervised trial confirm the planning timezone, future window, quiet period and UTC-day cap. Verify trigger capacity, `/planning`, `/schedules`, `/notifications` and `/proactive` again. The approved private configuration sets `PROACTIVE_PAUSED=0` and includes `*/15 * * * *` alongside `17 3 * * *`. Verify both triggers after deployment.

1. Set `/notifications quiet HH:MM-HH:MM`, the approved `/proactive limit N` and `/notifications on`. Do not lift an existing emergency stop without permission.
2. Use `/schedule once YYYY-MM-DDTHH:MM+HH:MM reminder Synthetic check` with the actual future local time and UTC offset. Record the returned ID. Check `/schedule status ID` and `/proactive jobs` after the next eligible quarter hour and the following tick. Match one arrival to one dispatch. A duplicate-free ledger alone cannot prove device receipt.
3. Verify quiet-hour deferral, cap exhaustion, cancel-before-due and emergency stop only in individually agreed windows. Quiet hours defer work. A reached daily ceiling ends the occurrence with a quota result. Cancel pending test entries using `/schedule cancel ID`. Use `/proactive stop` and `/notifications off`. Already dispatched work may finish. Never replay an ambiguous send.
4. Use interactive `/briefing`, `/evening`, `/unfinished` and `/planning`. Scheduled summaries need separately approved once-only entries ending in `briefing` or `evening` with no text. Avoid daily and weekly entries. Return to paused dispatch and cleanup-only configuration at trial exit. Recheck schedules, consent and triggers.

The sections below are historical. Do not run their earlier migration or recurring-schedule examples against RC5.

## RC3 operator acceptance

Production has only the cleanup trigger. Do not create any schedule until the owner authorizes a supervised delivery window, local timezone, quiet period and daily ceiling. Inspect existing schedules first. A separate approved operator release must unpause dispatch and install the documented quarter-hour trigger. Verify capacity and check for old due schedules before enabling notifications. Check `/proactive` and `/schedules`. Use synthetic titles, one owner, future times with explicit UTC offset, and one test at a time.

1. Set `/notifications quiet START-END` with local HH:MM values and `/proactive limit 1`. Then use `/notifications on` and, only if intentionally lifting a previous stop, `/proactive resume`.
2. Use `/schedule once ISO_TIME reminder Synthetic check` outside quiet hours. Wait for a tick and verify one actual Telegram message, `/schedule status ID` and `/proactive jobs`. Check that the next tick does not repeat it. Verify a second test is suppressed at the daily ceiling. Check actual timestamps against UTC day boundaries.
3. Across authorized windows use `/schedule daily ISO_TIME reminder Synthetic repeat`, `/schedule daily ISO_TIME briefing`, `/schedule daily ISO_TIME evening` and `/schedule weekly ISO_TIME weekly`. Verify actual delivery and the next local time. Confirm recurrence across two real occurrences before declaring it tested. Verify quiet-hour suppression and subsequent eligible delivery. Cancel each test with `/schedule cancel ID`. Never raise the ceiling simply to finish a test.
4. Stop with `/proactive stop`, verify suppression and test interactive `/evening`. Use `/notifications off` and inspect outstanding schedules. An already-dispatched request may finish. An ambiguous send must not be replayed. Use `/proactive retry ID` only once for a confirmed eligible local failure before dispatch. Keep deliberate transport faults in the local suite.

No live scheduled delivery or emergency-stop test is recorded for RC3. [Acceptance](V1_ACCEPTANCE.md)

## Operation

The existing daily cleanup runs at 03:17 UTC. The additional quarter-hour trigger considers one due schedule per invocation. Both an owner-created schedule and /notifications on are required. Existing reminder records remain inert until the owner links an open task with /schedule task ID. An operator must authorize an actual deployment separately.

| Command | Effect |
| --- | --- |
| /notifications on or off | Enable or suspend all proactive deliveries in this owner account. |
| /notifications quiet 22:00-07:00 or /notifications quiet off | Set quiet hours in the current planning timezone. |
| /schedule once 2030-02-01T14:00+05:30 reminder Prepare slides | Set a one-time text reminder. |
| /schedule daily 2030-02-01T08:00+05:30 briefing | Schedule a local morning summary. Other choices include evening, weekly, unfinished and maintenance. The first instant is explicit. Recurrences follow the wall time in the planning timezone saved at creation. |
| /schedule weekly 2030-02-01T18:00+05:30 weekly | Recur on the weekday of the first occurrence. |
| /schedules [page] or /schedule status ID | Inspect the next UTC instant and five recent occurrence outcomes. |
| /schedule edit ID ISO_TIME, /schedule pause ID, /schedule resume ID, /schedule cancel ID | Change the next instant and recurrence anchor, suspend, resume or permanently cancel. Recreate a task-linked schedule after changing its stored reminder. |

D1 migration 0009 adds preferences, schedule definitions and occurrence records. Each occurrence has a unique schedule ID and due instant, a 90-second claim and at most two preparation attempts. The delivery claim rechecks owner consent, current occurrence, task state and token before sending. An interrupted dispatch records an unknown outcome and is never automatically resent. Revocation cannot recall a message already in flight. The tick skips occurrences a day late and coalesces missed recurrences. Local time changes can skip a nonexistent time. A daily owner budget permits eight preparation attempts. Quiet hours defer eligible work to another tick. The Worker retains bounded occurrence metadata and the existing daily cleanup schedule.

## Free-tier assumptions

The owner previously confirmed Workers Free. The last verified private account snapshot on 2 December had one existing Worker and D1 binding. Fresh authenticated scheduling metrics were unavailable for this phase. The new config uses two cron expressions. A quarter-hour tick adds 96 invocations per day before owner traffic. Free limits are account-wide, including 100,000 requests daily, five cron triggers, 10 ms CPU per cron invocation and 50 D1 queries per invocation. Free D1 includes five million rows read and 100,000 rows written daily. The platform's live CPU and account-wide usage require a deployment measurement. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Cron triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

## On-demand executive reviews

/briefing shows the current local date, up to three ready priorities, deadlines, recorded projects, goals, commitments and pending reminders. When a manual window exists it reruns the existing planner with current constraints and reports deferred work. /evening and /weekly summarize recorded completions and milestones. /unfinished shows outstanding high priorities and dependency blocks. /obstacle TEXT records or replaces a short update for the local day. Attendance, income and progress require owner evidence. These commands and their scheduled counterparts use zero inference calls.

Migration 0010 adds daily obstacle notes with 30-day cleanup. Pass B passed 111 automated tests, 18 routing fixtures, strict TypeScript, local migrations and workerd scheduled delivery. Dry-run size was 198.37 KiB (59.84 KiB gzip).

## Pass A evidence

108 automated tests, 18 offline routing fixtures, strict TypeScript, local migrations and a workerd scheduled-event smoke passed. The smoke invoked the registered handler twice using an intercepted Telegram transport and recorded one notification. No live notification was sent. The bundle measured 190.82 KiB (58.04 KiB gzip). The historical 0008 regression is pinned to its target schema. The capability expectation tracks the new application version.

## Bounded workflows and continuation

The registry in src/scheduling/workflows.ts declares inputs, permitted reads, completion criteria, destination, budgets and time limits. Every workflow delivers only to the configured owner's private Telegram chat. Maintenance reports counts of issues among eligible records on the first page. It does not edit memories. Notifications, public search and incoming Telegram messages have separate authorization and accounting paths.

To configure a public lookup, use `/schedule weekly 2030-02-01T18:00+05:30 research Cloudflare D1 limits` and enable notifications. The existing public-query validator and research tool run on the exact owner-supplied topic. The provider adapter can narrow a query to an official domain. No memories, task titles or conversation history enter the search. A lookup may reserve one Tavily call against the existing owner budget, zero Gemini calls and one notification attempt. Search output is labelled as excerpts. A model cannot create schedules or select arbitrary tools.

Migration 0011 stores the intermediate public result until delivery finishes. A recovered prepared occurrence sends the stored result. A crash after starting a search or dispatch and before recording its result produces an unknown outcome on lease expiry. The owner can inspect /schedule status ID before deciding whether to schedule another attempt. Local summaries are rebuilt from eligible records. Consent and task eligibility are checked again before a send.

## Final verification and remaining work

| Evidence | Result |
| --- | --- |
| Baseline | Stabilized 0.3.0 at 144575475e9f985ea1b70331396ce69501219227, 104 automated tests |
| Pass A | f4096c2e78a43ac21a75351e3ca939ea1ddf5d64, 108 tests |
| Pass B | ff2cc5d9d45e8b77266f3bd85f48fc4eabccebb9, 111 tests |
| Supplied Pass C requirements | 118 automated tests, 18/18 routing fixtures, strict TypeScript, local D1 and bundled workerd smoke passed. Bundle 204.53 KiB, gzip 61.72 KiB. |
| Upgrade | Populated 0008 retained the legacy reminder and idempotency key, with zero new subscriptions or consent. Foreign-key checks passed. |
| External services | Search and Telegram transports were intercepted in tests. Live proactive delivery, hosted CI, actual Cloudflare CPU and Android acceptance are unverified. |

## RC1 operator reference · 6 December 2026

The completed Pass C checkpoint is cc8eda8934a4f99f3da805d342b0c2df434df5bc (120 tests). The final Pass D checkpoint is identified by the annotated tag v0.4.0-rc.1. Its 127 tests, 18 routing fixtures, strict TypeScript, local D1 migration check and bundled workerd smoke all passed. The bundle was 221.01 KiB, or 66.01 KiB gzip. Telegram and provider HTTP were intercepted during this verification.

| Owner command | What it does |
| --- | --- |
| /job task \| profile academic | Parks the missing task title, explains the decision and alternatives, and offers an independent profile-status read. /run ID executes the available step. |
| /answerjob ID TEXT | Supplies the exact missing input for a research, task or note job. A resumed internal write still needs a fresh applicable approval. /jobs ID displays recorded results, remaining steps, unresolved input and local reservations. /canceljob ID closes the job. |
| /focus on, /focus, /focus off | Enables, inspects or disables deterministic reviews. During opt-in, the planner records a deferral at most once per task per planned date. Repeated high-priority deferrals, open deadlines, shared goal target dates and capacity conflicts are review signals. |
| /focus missed ID | Records the owner's report that a past commitment was missed. A past appointment alone supplies no evidence of attendance. |
| /schedule daily ISO_TIME focus | Requests scheduled focus reviews. Focus opt-in, schedule consent and current notification permissions are required. |
| /proactive | Shows the owner's emergency stop, notification consent, daily dispatch reservations and ceiling. |
| /proactive stop or /proactive resume | Stops all proactive workflows for this owner or releases that stop. Resume preserves other consent settings. Interactive commands remain available. /notifications off also suspends notifications. Operators can set PROACTIVE_PAUSED=1 to disable quarter-hour execution across owners. |
| /proactive limit N | Sets a UTC-day ceiling of 0–8 dispatch reservations, including sends with unknown acknowledgements. The default is eight. |
| /proactive jobs | Shows recent occurrence outcomes, pending inputs and unresolved or unsuccessful jobs. /schedule status ID gives the occurrence history. |
| /proactive retry ID | Explicitly allows one additional local preparation attempt for a known failed one-off schedule within 24 hours of its due time. Searches, cancelled work, previously dispatched work and unknown outcomes are ineligible. |

### Recovery, permission and resource boundaries

An unanswered question remains parked until answered or cancelled. Each incoming command performs bounded work. Independent reads continue on /run while the requested action waits. The assistance record has a blocker, decision, alternative and independent action and can be rendered through a future interface. No telephone or repeated escalation notification is involved. Model-generated suggestions cannot introduce an executable action. Public results are checkpointed before delivery staging. A crash before that checkpoint can leave an unknown outcome, which requires owner review.

Interactive and scheduled consumers use the same owner ledger. A scheduled search can reserve at most one upstream call per occurrence and can use only the lower half of the configured daily search allowance. With just one search available per day, it is reserved for interactive use. Scheduled admission also stops at six owner requests per minute or 45 per UTC day, below the interactive limits of 12 and 90. Briefings and focus reviews use zero model calls. Reservations measure permission to attempt work. Provider billing and delivered notifications require separate evidence. Stop takes effect once recorded; it cannot recall an in-flight request. A held delivery lease may delay acknowledgement of the stop.

Daily maintenance processes bounded batches of expired cache, temporary data and old execution state. An expired retention deadline archives the memory and revokes its provider grant. Permanent records are retained. Duplicate, conflict and age findings are suggestions for the owner. The batch size bounds mutations per statement; production CPU and rows scanned have not been benchmarked. A large backlog can span more than one cleanup.

### Production upgrade and rollback

1. Verify the private GitHub candidate commit, annotated tag and hosted CI. Windows Credential Manager denied vault access in the development process. The hosted checkpoint remains unverified.
2. Reauthenticate to the intended Cloudflare account. Confirm Workers Free, headroom for two cron triggers, the existing Worker version and traffic, D1 binding and ledger, secret names, webhook and unfinished deliveries. Record the active version, cron configuration and a fresh D1 recovery bookmark privately.
3. Prepare a private staging directory from the exact tagged source, preserve production bindings and secrets, and set PROACTIVE_PAUSED=1 for the initial rollout. Review the dry-run and pending migration names. The last observed production ledger ended at 0004 on 2 December; refresh it before acting. From 0004, expect 0005–0013. From 0011, expect only 0012 and 0013.
4. Obtain explicit owner authorization before remote writes. Pause incoming owner activity and reconcile unfinished dispatches. From the staged candidate config run `wrangler d1 migrations apply DB --remote`, inspect the ledger, then deploy the verified Worker with the agreed configuration. Check the active version, health, webhook, owner access and preserved memory permissions. Enable proactive operation separately after the owner accepts the smoke test.
5. For rollback, keep proactive execution paused, reconcile unknown sends, and remove the quarter-hour trigger before routing traffic to an older Worker whose handler treats every cron as cleanup. Roll traffic back to the privately recorded version, verify cron configuration again, then check health, webhook, binding and owner access. Keep additive schema and later owner data intact. A D1 restore needs a separate decision about records written since the bookmark.

Local rollback to the immediately preceding Pass C uses `git switch --detach cc8eda8934a4f99f3da805d342b0c2df434df5bc` on a clean checkout. The release ZIP includes only committed source and documentation. Production scheduling, Android delivery, actual Cloudflare CPU and provider-billed consumption remain unverified.
