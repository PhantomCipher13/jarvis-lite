# Phone acceptance

## Restricted RC5 · owner verification pending

**Current state.** Voice is off pending a separately approved fix. Do not send a voice note on the current deployment. Use the existing private Telegram chat for `/providers on` and `/notifications on` only when ready for the controlled trials. Confirm the grant using `/providers`, `/notifications` and `/proactive`. Coordinate one future reminder with the operator. Do not create a second copy while waiting for a trigger.

Power the laptop completely off. Disable Wi-Fi and use the existing private bot on mobile data. Record time, observed version and pass/fail only. Do not forward transcripts, screenshots or memory contents.

1. Send `/capabilities`, `/providers` and `/usage`. Expect RC5 and Gemini primary. Configured providers can still be cooling down.
2. Check `/details ID` privately for a known saved record and its existing grant. Send `/tasks all` for a known task. Close and reopen Telegram and repeat the checks. Do not change permissions or execute old jobs.
3. Send `/briefing`, then `/evening` and `/unfinished` at night. Review `/planning` and choose tomorrow’s priorities manually. Only supply a planning window if you intend to save a plan. These reads do not establish scheduled delivery.
4. For an approved reminder, stay offline on the laptop for the scheduled tick and the next quarter-hour tick. Verify a single arrival and `/schedule status ID`. Follow [supervised scheduling](PROACTIVE.md). An inactive scheduler cannot pass this test.
5. After English voice activation only, send `/voice both` and record “Public voice question, what is gravity?” under ten seconds. Check relevance, audible English and the written answer. A generic audio notice is distinct from a spoken answer. Verify `/voice off` afterwards. A successful dual reply alone cannot prove live failure recovery.

For normal chat ask “What is gravity?” Check provider attribution without forcing a real outage. Try one public lookup with `/research site:developers.cloudflare.com Workers AI daily free neuron allocation`. Verify the cited publisher and unit or record a partial answer. Recheck `/usage`. For a daily plan use `/today 90` only when 90 minutes are genuinely available. Use `/replan 40` if that drops to 40 minutes. For tomorrow choose a real date and window with `/today YYYY-MM-DD 09:00-10:30`. These commands save planning state. Report only pass/fail, approximate arrival times and any redacted error.

## V1.0 RC3 · 13 December 2026

The existing Telegram webhook had zero queued updates. Its Worker returned HTTP 200 in 979 ms with the RC1 version header. The owner reported successful phone-based capability and provider checks, authorized business advice, task creation and retrieval, buffered planning, shorter-window deferral, a briefing and profile permission checks. A proposed job awaits a verified result. No production changes were made in this phase.

## Release boundary

GitHub’s annotated RC2 tag resolves to `4334253744c02a993f994429bf07d1be96af2d90`. The remote branch `fix/v1-final-reliability` ends at `932034c7d1069140fb9eb5bc718e8a1907809edc`. The only changed path is `docs/V1_FINAL.md`, correcting a Telegram command. Both hosted checks passed. [Tag CI](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/48936829673) · [Branch CI](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/48936829426)

RC2 already has bounded Gemini retry and recovery, permission-aware profile routing, explicit-plan evidence retention and distinct D1 storage scopes. It can still treat an internal numbered heading as a completed truncated answer, accept unsupported verification language and omit a requested review. RC3 on `fix/v1-phone-acceptance` addresses these cases. The public release still requires a decision on the exact SHA and separate production approval. All candidates use schema 0018.

## Tests and limitations

Node 24 passed strict TypeScript, 168 automated tests including the 158 baseline cases, 18 routing fixtures and the bundled Worker/D1 smoke. The version assertions now expect RC3. The local migration ledger is current. The populated rehearsal verified interruption during 0006, recovery through 0018 and preservation of replay position and continuation. Synthetic transports covered schedule consent, quiet hours, reminder suppression after task completion, a notification ceiling of one, overlapping briefing ticks, emergency stop, speech fallback, OAuth confirmation, encrypted credentials, availability clipping and revocation.

A separate synthetic task job survived three SQLite reopens between proposal, approval request, execution and replay. Its state was completed with cursor one and exactly one persisted task. The owner's actual job requires inspection in the private chat.

### Bounded evaluation

Twelve variants were fixed in `evaluation/phone-acceptance.json`. The handler used a synthetic profile, real SQLite and intercepted Telegram delivery. Seven cases called a real provider during the last full run. Five used local operations. Direct Gemini comparisons were excluded from completion and latency figures. The grades are an engineering review of the recorded responses. The repeated runs use the same scenarios, so only the first exposure is held out.

| Run | Findings |
| --- | --- |
| First exposure | 11 of 12 met the written criteria. The feasible strategy implied immediate income. A transient Gemini 503 recovered on retry. Median 953 ms, maximum 4,169 ms. |
| Intermediate check | The D1 answer correctly gave both limits but falsely flagged plan eligibility as unfinished. A review introduced an unsupported observation. Both prompted corrections. |
| Last full run | 11 complete, one incorrect, zero transport failures. Median 790 ms, maximum 2,636 ms. The financial answer contradicted itself by giving both four and five sales. |
| Subsequent financial check | The final arithmetic path returned contribution 150, volume 4.8, minimum five sales and surplus 30 with zero provider calls. A new full run was not scored after this correction. |

The last full result was **91.7%** on the bounded suite. Logical deduction, integer arithmetic, the time allocation, synthetic personal recall, cited D1 limits, compound reasoning, planning, replanning, persistence, job execution and the two-pass review met their recorded criteria. The review recommended a scoped pilot and asked for missing terms. The question assumed existing commercial friction, which should be checked with the owner.

JARVIS took 1,181 ms on the deduction and 1,108 ms on the schedule. Direct Gemini took 504 and 810 ms respectively. Both got the deduction right. The direct strategy assumed immediate guaranteed income. The application qualified the payment timing. The full run used ten Gemini attempts including two direct calls, one search and 6,304 reported input and 793 output tokens.

One scored research question yielded one relevant official citation supporting both 500 MB per free D1 database and 5 GB total per account. The reported source date was a search estimate and differed from the publisher's update date. This single check gives no general citation accuracy estimate. [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)

**Separate stress case.** Workers AI versus Gemini billing used two searches and one synthesis in 2,564 ms. Both publishers were retrieved. The model's selected claim failed validation and the application delivered labelled excerpts. This case remains incomplete and falls outside the original twelve. Counting it gives 11 complete responses in 13 cases. The output guard detects tested verification claims and score formats. It cannot certify every paraphrase.

Across the saved phone-phase runs on 12 and 13 December, including all diagnostic attempts and direct controls, the harness recorded 39 Gemini attempts, 11 Tavily requests, one recovered HTTP 503, 22,617 reported input tokens and 3,050 output tokens. The daily limits apply per owner in production. The isolated evaluation sessions do not share production counters. Billing totals and account-wide remaining quota require dashboard checks.

### Independent documentation check

Workers AI meters usage in neurons, with 10,000 per day shared across the account. Higher usage needs Workers Paid and some models have their own restrictions. Gemini API access and rates depend on model and tier. Free access has model-specific rate limits. Upgrading requires connecting billing. Token rates vary by model, input and output. No fixed cross-provider conversion or monthly subscription equivalence was established. [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) · [Gemini billing](https://ai.google.dev/gemini-api/docs/billing)

## Operator and owner gates

1. Reauthenticate Wrangler, check the intended account, active immutable version, D1 binding, ledger, preservation metadata, private recovery bookmark, webhook, installed secret names and remaining free allocation. The last login attempt timed out. RC2 text and AI-binding configurations passed local dry runs. The AI binding is prepared in private staging only.
2. The owner must identify the authorized commit. A text-only release keeps all four optional gates off. Recheck hosted CI and health for the selected release. If a mandatory check fails, use the explicitly authorized Worker-only rollback to the last healthy version and recheck traffic, health, webhook and owner access. Reconcile newer writes and obtain separate approval before any D1 restore.
3. With the laptop fully shut down, use mobile data on Android. Send `/status`, inspect a known task with `/task show ID`, and send `/briefing`. Confirm fresh responses and the expected task state. For the existing proposed job use the [private job procedure](TELEGRAM.md). Report only completion status and elapsed time.
4. Confirm remaining account-wide neuron headroom before any optional inference. Authorize secondary text and speech separately. Verify fallback using only a standalone public question. For speech, begin with a short nonconfidential question in each language. Compare intended meaning, actual transcript or task interpretation, written fallback, latency and dashboard deltas. The pinned synthesis model is English. [Llama](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/) · [Whisper](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/) · [Aura English](https://developers.cloudflare.com/workers-ai/models/aura-2-en/)
5. The last authenticated snapshot lacked the three Google OAuth and encryption secrets. Configure the existing callback with only the free/busy scope, use private secret prompts, check one synthetic interval and disconnect. Confirm token revocation and return to manual commitments. [Calendar setup](VOICE_CALENDAR.md)
6. Authorize proactive scheduling separately. Test a future reminder, a briefing and an overnight quiet period. Inspect the notification count and use `/proactive stop` before any additional scheduling. Verify stopped dispatch while interactive commands work. [Scheduling](PROACTIVE.md)

Stable V1.0 requires owner acceptance. Keep the benchmark export, deployment configuration, private record identifiers, bookmarks and account data outside the public repository.
