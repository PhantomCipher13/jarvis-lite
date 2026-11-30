# Phase 0 development audit · 30 November 2026

**Decision.** Preserve the local 0.2.1 candidate as the development baseline. It passes the existing local suite, but three small counterexamples disprove broader claims about citation validation, money arithmetic and multi-intent coverage. Phase 0 changed documentation and Git history by adding local checkpoints. It introduced no application change, remote migration, production deployment or paid service.

## Repository and production identity

On entry, main and the fix branch pointed to 0fa551ff7c62cfc65d20d6b2466c6e1b36fddd1a. The working tree on fix/v0.2.1-intelligence-reliability had 17 modified files and six new files for 0.2.1. Package metadata, the lockfile and the runtime manifest identify 0.2.1. These changes became candidate checkpoint 59f4212aca09aa5a8b9b2d008afa42dd40f94826. The audit branch derives from that commit. No existing AGENTS.md, Git remote, Git release tag or GitHub Actions workflow was found. Local 0.1.0 and 0.2.0 ZIPs exist. The preserved 0.2.0 ZIP SHA-256 is 07acbfc348edbb940e3517220f06326b9d8f541fc4b184dde69a3b1b3ca84c62. Hosted GitHub history and CI results cannot be inferred from this checkout.

The private deployment uses one Worker and one D1 binding named DB, a Telegram webhook, Gemini inference, Tavily search and a daily UTC cleanup. The public source carries a placeholder database ID. Prior deployment records establish that 0.2.0 was published and migrations 0001–0004 applied. The owner reported real Telegram, Gemini and Tavily use. Today's public GET /health returned jarvis-lite and ok. That route exposes no release fingerprint. Wrangler reported expired authentication and the owner selected the public check only. **The current active version, D1 ledger and byte-for-byte production parity are unverified.** No private messages or production database rows were inspected.

## Four foundations and the original live failures

| Foundation | Existing implementation | Audit conclusion |
| --- | --- | --- |
| Intelligence | Ten modes, fourteen frameworks, eleven knowledge topics, bounded context, application manifest, per-update trace, Gemini review and research synthesis. | 0.2.1 is materially implemented. Capability reporting and personality instructions improve grounding. Advice quality remains variable. |
| Memory | Owner-scoped D1 records, explicit and per-provider grants, restrictions, opt-in history, journal, idea vault, feedback, review and retention. | Context-off explains the original lack of continuity. Existing owners keep their preference. Context days, clear/off and scoped continuation are tested. |
| Agent architecture | Authenticated request handler, deterministic commands, advisory classification, per-section routing, bounded batches, budget-wrapped adapters, synchronous delivery. | No autonomous scheduler for user tasks. The cron performs cleanup. A resumed request gets a new bounded execution. |
| Reliability | Lease per owner, atomic staged mutations, chunk cursor, numbered segments, duplicate handling, source-linked fallback, owner-scoped pending plans. | Unit and runtime tests exercise recovery paths. A send accepted just before a failed checkpoint may be repeated. |

| Reported behavior | Source path in 0.2.0 | Local 0.2.1 status |
| --- | --- | --- |
| Denied having storage or tools | Advisory system prompt said the model had no tools and supplied no application manifest. | Full deterministic /capabilities and a shorter prompt manifest distinguish the application from the model. Configuration does not prove provider availability. |
| Research returned excerpts | The search adapter formatted the Tavily passages and the handler returned them directly. | A budgeted Gemini pass produces claims. Server code selects source URLs and checks quotes and figures. Labelled excerpts remain a fallback. A reproducible attribution defect remains below. |
| Missed research in a compound request | The single-mode route acted on the whole question. Public-query length and privacy checks could also prevent a lookup. The owner's original full benchmark transcript was unavailable. | Numbered sections support an independent public lookup and batched advice. Natural-language splitting remains heuristic. |
| Answer ended around question nine | Gemini MAX_TOKENS and a separate 6,000-character application ceiling both led to shortened text. Telegram already had a splitter. The original provider finish reason was not recorded. | Completed text avoids the old ceiling. New deliveries are numbered. Unfinished sections can resume under a fresh update budget. Section headings remain an imperfect completion signal. |
| Psychological assumptions and guaranteed sales | Prompts called for professional advice but omitted specific grounding rules for motive and contingent income. | Prompts now separate observed behavior from hypotheses. Some sales expressions have deterministic checks. Prior live answers still introduced unprovided business conditions. |
| No conversation continuity | Opt-in history was disabled on the live instance. | /context status, on, off, days 1–7 and /clear provide explicit control. History stays off by default. |

## Prioritized findings

1. **Release blocker — an exact quote can support a different claim.** An offline probe supplied a retrieved passage saying only the paid plan includes 100 requests per day. The synthesis validator accepted a free-plan claim with the same number, exact quote and valid source ID. Links, numbers and selected unit words are checked. Plan, subject, negation and semantic support are incomplete. This can mislead an owner making quota or spending decisions. Require a regression with contradictory claims and a safe fallback before deployment.
2. **Incorrect decimal arithmetic.** A synthetic input containing two packages at $1.50 each emitted a deterministic total of $2. The integer-oriented price regex consumes the prefix before the decimal. Correctly parse supported money formats or decline unsupported input. Cover decimal, percentage, recurring-price and cost-versus-revenue examples.
3. **Compound routing and completion coverage.** A three-line bullet list with pilot comparison, current limits and launch advice yielded one section. Grouped completion infers progress from output headings. A heading can exist without a satisfactory answer. Continuations retain indices and optionally the original text, but previous evidence and intermediate conclusions do not automatically follow every batch. Test cross-section dependencies, list formats, omitted headings and user-directed search restrictions.
4. **Provider and security boundary.** Synthesis sends bounded public excerpts to Gemini. Malicious source prose can influence the answer even when it cannot call tools. Text-based sensitivity filters cannot identify every private fact. Test instruction-bearing sources, unsupported caveats and links embedded in source prose. Keep personal context outside public queries and research synthesis.
5. **Maintenance debt.** Evidence travels as formatted text through the search, cache and synthesis interfaces, then regex parsing recreates records. Routing and privacy checks occur at multiple layers. The optional execution summary is per update. It is not a durable event log, and model failures can include budget-related interruptions. Introduce typed evidence at the boundary before expanding tool integrations. Keep source parsing, security and rendering independently testable.
6. **Evaluation and operations.** Eighteen routing fixtures and three additional live-case definitions are insufficient to establish the requested twelve-scenario quality evaluation. Several cases informed tuning. The runner can report HTTP success for a fallback that still needs assessment. A beta emulator is pinned; compatibility with the production runtime must be checked after an authorized release. A public version fingerprint and CI are absent. The user has not supplied GitHub publishing authorization.

## Verification and prior live evidence

The [test record](TESTING.md) gives commands, tools and regression expectations. A clean export of the candidate passed strict TypeScript, 69 tests, 18 routing fixtures, local D1 migrations and the bundled workerd smoke test. A populated local 0004 database upgraded to 0005 while preserving its history opt-in and pending delivery cursor. The three audit probes above were intentionally run outside the passing regression suite.

The following operator-side records are from **27 November development iterations**. They used actual external APIs, synthetic questions, simulated Telegram and local SQLite. They are historical observations, not new measurements of this exact commit. No model or search calls were made in Phase 0.

| Synthetic request | Observed time and usage | Answer or failure |
| --- | --- | --- |
| Unsent outreach email | 1.954 s, 2 Gemini calls, 641 reported tokens | Distinguished an unsent draft from evidence of fear or lack of commitment. |
| Unsigned museum offers | 2.675 s, 2 Gemini calls, 824 tokens | Recognized zero signed contracts. Omitted the conditional gross opportunity in that run and made a broad claim about museum buyers. |
| Compound library pilot and Workers limits | One iteration took 4.860 s, 2 Gemini calls and 1 search. A later run took 9.719 s, 1 Gemini call, 811 tokens and 1 timed-out search. | First run synthesized the allowance and suggested pilots but invented pilot costs. Later run kept section one unfinished and delivered other advice. |
| D1 free-tier quota | 2.786 s, 1 Gemini call, 555 tokens and 1 search | Numeric validation rejected synthesis. The owner received labelled excerpts and a continuation instruction. |

**Independent human scores are unavailable.** End-to-end Telegram latency, production billing totals, current free quota headroom and laptop-off operation on the audited build were not measured. The published limits in the code are reservations. A provider dashboard is required to verify account-level usage.

## Migration, security and release decision

0005 adds retention_days to owner_settings (default 7), format_version to deliveries (default 0), and the pending_plans table and expiry index. Existing replies keep the legacy formatting and cursor. New staged replies use format 1. Run against the existing DB only after owner authorization. No schema change is necessary to keep serving the previous release. A rollback can reintroduce the old retention and splitting semantics; drain pending deliveries and preserve a matching Worker version and D1 recovery point. [Recovery procedure](HANDOVER.md)

The Git checkpoint and source ZIP are the handoff. Keep operator files, real bindings, credentials, evaluation transcripts and database files outside Git. The next acceptance decision is whether Phase 1 has fixed the contradictory-citation case and demonstrated quality on at least twelve independently frozen scenarios within current budgets. [Security](SECURITY.md) · [Roadmap](ROADMAP.md)
