# Proactive scheduling · local candidate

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

The source brief ended in C3 after completed and pending steps. The workflow checkpoints implement those two requirements. The rest of C3 and Pass D require the missing specification. Production remains on its previously deployed version. Keep the older release and its migration ledger separate. Before any proposed rollout, refresh account headroom, CI, active deployment, webhook and D1 bookmark, then request explicit authorization. For a local rollback on a clean checkout, switch to v0.3.0-rc.1-stabilized. A future production rollback must first disable the quarter-hour trigger and reconcile any in-flight dispatch, since the previous handler runs maintenance for every cron event. Preserve additive tables and later owner data.
