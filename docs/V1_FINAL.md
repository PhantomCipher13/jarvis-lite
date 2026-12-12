# V1 text release and acceptance · 12 December 2026

Production runs RC1 at `9232a6ba`. The 11 December rollout put the existing Worker at 100% traffic on the approved version. All 18 migrations were present. Private comparison of six legacy tables passed, including pre-existing records, permissions and delivery position. The operator recorded a fresh recovery bookmark before the rollout. On 12 December a read-only check found the expected Telegram webhook, zero queued updates, HTTP 200 health and release header `1.0.0-rc.1`. Recovery records stay in operator storage.

The RC1 branch and annotated candidate tag exist on GitHub. Both hosted verification runs at the RC1 SHA passed. RC2 has local verification on `fix/v1-final-reliability`. Its schema is identical to RC1. Stable promotion, RC2 production deployment and the four optional integrations await separate acceptance. [RC1 CI](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/48077757599) · [Second CI run](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/48077757182)

## Production evidence

Authenticated synthetic requests to the actual RC1 Worker completed `/capabilities`, `/providers` and `/usage` in 3.28, 2.14 and 2.12 seconds respectively. The verification included D1 completion and replay. An unlisted sender was ignored, a request missing the webhook secret returned 403 and an authenticated empty event returned 200. The research smoke took 5.34 seconds including verification. It recorded one Tavily reservation and a successful 556 ms Gemini generation with 267 input and 16 output tokens. The operator discarded the Telegram response, so its wording has no quality score. These probes used synthetic inbound updates, not an Android device.

The owner confirmed Workers Free, an unbilled Gemini project and Tavily pay-as-you-go disabled. The pre-deployment snapshot measured two Worker requests, ten D1 rows read, two written and 430,080 bytes stored. These are historical counters. The benchmark below used a separate local SQLite database. Actual account-wide remaining Gemini quota, CPU consumption, Tavily credit balance and final invoice were not measured in that benchmark. Workers AI was listed in the account model catalog. Its documented free allocation is 10,000 neurons per day shared across the account. No secondary inference was invoked. Its latency, answer quality and available account headroom remain unverified. [Model](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/) · [Allocation](https://developers.cloudflare.com/workers-ai/platform/pricing/)

## RC2 verification and answer quality

Node 24.19.0 passed strict TypeScript checking, 158 automated tests, all 18 offline routing fixtures and the compiled Worker/D1 smoke. The populated rehearsal applied 0005, interrupted 0006, verified rollback, then resumed through 0018 with the previous records, continuation and delivery cursor intact. All 150 RC1 tests remain. Version assertions follow RC2. The simulated 503 assertions now require the recorded reason `unavailable` for both failed attempts.

The benchmark used the normal authenticated handler, synthetic memories and tasks, local SQLite and an intercepted Telegram transport. Gemini and Tavily requests went to their real endpoints. Five of the twelve questions took the deterministic path. An engineering review graded the actual returned text. Complete requires correct facts or state, all requested parts and material constraints. Partial means the response helped but missed a requested condition. Failed means there was no usable result. Owner scoring remains independent.

| Full-run scenario | Result | Observed evidence |
| --- | --- | --- |
| Logical deduction and repeated deduction | 2 complete | Both rejected the possibility of a heavy blue tile and explained the inference. |
| Arithmetic and financial reasoning | 2 complete | The calculator returned 391. Gemini derived contribution of 300 and break-even at three projects. |
| Strategic judgment | Partial | The 3+1 hour recommendation was feasible. The response exceeded the requested word limit and overstated the certainty of losses. |
| Authorized profile recall | Complete | Both synthetic profile facts were correct. No lesson or exercise appeared. |
| Official-source research | Partial | It disclosed an unvalidated synthesis and supplied qualified official excerpts. The first full run had cited only the account limit. |
| Compound request | Complete | It compared the two uses of time and returned 180. |
| Feasible planning and replanning | 2 complete | The planner reserved a buffer, deferred the larger task, then removed the first task when available time fell below its duration. |
| Task persistence | Complete | Both task IDs and estimates survived closing and reopening the SQLite file. |
| Capability accuracy | Complete | Reported the configured providers, permissions and disabled features. |

The final full run before the scoped table correction scored **10/12 complete (83.3%), 2/12 partial, 0/12 failed**. Median latency was 623 ms and the maximum was 1,493 ms. This misses the 90% target. The first full run also scored 10/12, median 599 ms and maximum 1,620 ms. It produced an unsolicited lesson in the strategy answer. Three additional controlled scenarios passed for transient 503 recovery, malicious instructions in research, and privacy-preserving denial of alternate inference. They are excluded from the live answer-quality denominator.

The final full run used nine Gemini requests including two direct comparisons, plus one Tavily search. Gemini reported 4,587 input and 904 output tokens for those nine requests. Across both RC2 full runs and all three isolated retests, the benchmark used 21 Gemini calls and three Tavily searches, with 11,054 reported input and 2,220 output tokens. Direct Gemini answered the logic question correctly in 524 ms versus 1,109 ms through JARVIS. Both used one model call. On strategy JARVIS gave a feasible allocation in 1,493 ms. Direct Gemini contradicted itself about how to spend the fourth hour in 1,111 ms. On RC1 the same logic prompt needed two pipeline calls and 5,492 ms versus one direct call and 1,303 ms. This sample cannot establish a provider outage rate, a persistent speed gain or a general model ranking.

Two strategy retests informed the teaching and context fixes. A separate final research retest used one Tavily and one Gemini call. It returned the correct, cited 500 MB per database and 5 GB per account in 1,223 ms. The fix accepts complete, explicitly labelled tier cells from the official limits table and rejects clipped or qualified cells it cannot validate. The verified limits agree with the publisher. Retrieval dates shown as estimated can differ from the publisher's update date. The retest does not replace the incomplete first attempts. The exact final checkout has a targeted research retest and the full regression suite, not a new full live pass. [Official D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [Storage allowance](https://developers.cloudflare.com/d1/platform/pricing/)

## Owner acceptance

1. In the existing private Telegram chat send `/capabilities`, `/providers` and `/usage`. Check the version and that the optional integrations are disabled.
2. Send `/memorydetails 16` if the ID is still yours. Ask “What do you know about my business?” and “What am I studying?” privately. Compare both answers with the actual grants. Record only whether recall was accurate, any link rejection and whether a lesson appeared.
3. Send `/task add Acceptance outline | minutes=45 | priority=high` and keep the returned ID. Send `/today 90`, then `/replan 40`. Check the change to the suggestion and the buffer.
4. Shut the laptop fully down. From Android on mobile data, reopen the chat, send `/status` and `/tasks open`. Verify the saved ID, then send `/task done ID` with the actual number and check `/tasks open` again. A fresh reply and the state change verify cloud independence.
5. Send `/research site:developers.cloudflare.com D1 free database storage limit`. Check both the per-database and account limits against the linked source. For the candidate, also try “A fictional team has four hours. A paid delivery takes three hours and a demo takes four. Recommend a plan in under 100 words.” Record missing parts, word-limit breaches and rough elapsed time. Share pass/fail and the release version only.

## Promotion and rollback

Publish the candidate branch and annotated RC2 tag if authorized and verify hosted CI for the exact commit. Before a Worker-only deployment, obtain explicit owner approval for that SHA, refresh account, binding, ledger, traffic, recovery bookmark and headroom. Retain all four feature gates. After deployment repeat the health, webhook, authorization, preservation and Android checks. Consult the operator's private deployment record for the last healthy immutable Worker version. For a failed mandatory check use the approved Worker-only rollback and confirm traffic, health and the ledger. Database restoration requires separate approval and reconciliation of all records created after the bookmark. Stable tagging follows explicit owner acceptance. [Detailed rollout procedure](V1_RC1.md)
