# Security and privacy

## V1.1 preview

Apply the [Access setup and trust checks](WEB.md). Restrict the entire application hostname and block alternate hosts. No Access token may enter client JS, request logs, error messages or durable application storage. Verify a signed assertion even on client assets. The session belongs to Access. Keep cookies HttpOnly and short-lived. Private JSON requires exact Origin and same-origin fetch metadata, a custom fresh request identifier, no content encoding, bounded JSON and typed fields. No CORS headers are granted. See [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html). The stylesheet and JavaScript are private same-origin resources. Do not add third-party scripts, service-worker caching, unsafe HTML, remote fonts or telemetry to the reference client.

The lab uses a random loopback port, strict host and origin checks, explicit terminal approval and a short HttpOnly SameSite=Strict cookie. Its ephemeral signing key and synthetic SQLite state are process-local. Never proxy or tunnel this server. Run only on a trusted workstation. Automated browser approval exists only in the test harness. Hostile software on the same device is outside this trust model. The development-only ws override addresses [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr). Revisit it when upgrading Miniflare.

## Production RC5.2

RC5.2 uses a fixed set of voice rejection codes in the existing reply channel. No new logs or storage. Never forward exception text. The file's stable ID is transient, and cannot be used as a download URL. Require an exact identity match or the same stable identifier from the owner update and Telegram. Maintain voice path, body, size, duration, origin and replay bounds. Use synthetic fixtures only.

The RC5.1 release gate includes checking sentence boundaries, punctuation-only suffixes, incomplete prefixes, unsupported audio, restricted examples, caller identity and replay. Preserve the original consent and per-attempt limits. Speech recognition processes audio before the text privacy checks. Never promise that arbitrary audio is local or that the recognizer always preserves the invocation phrase.

The [RC5 English synthetic trial](VOICE_CALENDAR.md) exposed a public-prefix isolation defect. Keep voice disabled on `v1.0.0-rc.5` even when the AI binding is present. The corrected `v1.0.0-rc.5.1` is eligible for controlled English testing. Never use an authenticated synthetic update to grant model, audio or dispatch permission. Obtain actual owner Telegram opt-ins. Treat usage rows as delayed operational measurements. Reconcile provider receipts with account-wide analytics before enabling new calls.

## RC5 optional activation gates

Require separate approval for each private configuration change. Check current consent, pending work, account usage and the last known good version before deployment. Keep all unrelated switches unchanged. Preserve the existing D1 binding and webhook. No paid upgrade. [Workers AI limits and model rates](https://developers.cloudflare.com/workers-ai/platform/pricing/) provide 10,000 free neurons per UTC day shared across the account. A missing analytics group cannot certify an exact balance. Check the dashboard if needed. Local reservations are estimates. [Cloudflare data handling](https://developers.cloudflare.com/workers-ai/platform/data-usage/) also describes exceptions for stateful processing. Do not enable gateway logging or storage.

- **Fallback.** Keep Gemini primary. Only after approval add the `AI` binding, `WORKERS_INFERENCE_ENABLED=1` and `SECONDARY_INFERENCE=workers-ai`. Require `/providers on`. The closed public envelope excludes attached data, history, private topics and consequential work. The registry can prefer a faster eligible provider on routine requests. Use isolated synthetic primary failure and a single live “How does DNS work?” call. Check contributor, reservation and metered usage independently. Do not break production Gemini or send private negative fixtures to an external model. The fallback reservation ceiling is 1800 units/day.
- **Voice.** The same binding plus `VOICE_ENABLED=1` does not require enabling text fallback. Require `/voice both`. Cloudflare processes the audio. Use only the explicit public question path to Gemini for testing. Whisper large v3 turbo and Aura 2 English share the account allocation. The local speech ceiling is 2500 units/day. Keep the staged written answer. English only for this trial.
- **Scheduling.** Follow [the one-time trial](PROACTIVE.md). A grant for one integration never authorizes another. Preserve the prior trigger set privately. Disable optional flags and verify grants and pending work on exit.

For standalone trials keep the verified Windows runtime and model directory outside Git. Accept no model, endpoint or executable path from Telegram. Use the approved local directory and a private home. The managed benchmark checks the dedicated server startup address and refuses unexpected reachable interfaces. Never port-forward the local API. Disable cloud functionality before launch. [Procedure](HYBRID.md)

## RC4 review

A standalone message could contain confidential text even with history removed. Leave RC3 secondary inference off. The candidate permits only whole, recognized generic English questions or greetings, requires independent consent and rebuilds a single-turn envelope. Never expand this to an arbitrary topic wildcard. Scenario detection is a relevance heuristic. Owner grants and the separate provider boundary remain mandatory. Never treat a matching link as proof of freshness. Exact extraction URL matching, untrusted-text filtering, scoped parsers and stale-term rejection reduce risk. See [known limits](DAY1.md).

An official hostname establishes location only. Verify product, plan, billing unit and the cited passage separately. The model selects allowed numeric pairs. Missing or ambiguous records must never be mapped to the nearest surviving source. Do not expose production identifiers, dashboard screenshots, private transcripts, job approvals, OAuth callback arguments or D1 recovery data in release artifacts. [Current evidence](V1_ACCEPTANCE.md)

Official research checks HTTPS and publisher hostnames on both retrieval and synthesis. Search passages and dates remain untrusted. Explicit `site:` choices require the operator to verify the publisher for an unfamiliar product. Context-off continuation stores a digest, section positions and control flags. A completed search whose evidence has expired needs a new owner request. Check any synthetic exports separately before sharing. [RC3 evidence](PHONE_ACCEPTANCE.md)

RC2 reduces context exposure on self-contained questions. The webhook regression checks the outbound model envelope for both an unrelated shared record and a previous turn. Restricted memory, secondary-provider consent and host-bound tool authorization still apply. Retained public evidence is untrusted on replay and must pass the same source parser. Operator recovery bookmarks and live Telegram transcripts belong outside the source archive. [Acceptance evidence](V1_FINAL.md)

## V1 release and recovery

Owner commands and continuation input exclude Telegram forwards and via-bot messages. Restriction and revocation are accepted at the normal message cap. Use a private account-matched snapshot and a fresh D1 bookmark for rollout. Checkpoint inspection and public liveness do not establish permission to deploy. On regression reconcile owner writes and pending sends before selecting the previous Worker version. Database restoration needs a separate decision. [Security findings and recovery sequence](V1_RC1.md)

## Model destination permissions

The original Gemini memory and history grants apply only to Gemini. Workers AI additionally requires the operator flag, a configured provider role, an AI binding and current owner consent. Its adapter receives a fresh standalone public question. Voice-specific Gemini consent, private context, calendar intervals, imported records, research evidence and model-suggested actions cannot authorize forwarding. Validation and safety rejections terminate the model call. Usage rows retain numeric outcomes without prompt or reply content. A typed `/providers off` revokes future calls even under normal admission limits. An in-flight call may finish. [Model policy](provider.md)

## Voice and Calendar

Raw audio stays in request memory. Fixed Telegram endpoints and validated file paths use manual redirect handling. Audio reservations survive failed delivery. Cited answers and owner records remain written. Public spoken questions use isolated model context. OAuth uses one-use state, PKCE, ten-minute expiry, confirmation in the original owner's chat and separately managed authenticated encryption. The planner requests only occupied intervals. Disable URL query logging on the callback and keep the encryption key outside Git. [Security and revocation procedure](VOICE_CALENDAR.md)

## RC1 stop and recovery boundaries

Owner stop and the deployment pause guard proactive dispatch. An in-flight provider request or message can still finish. Unknown sends consume dispatch capacity and remain ineligible for retry. Focus reports use eligible owner records and require opt-in. Maintenance preserves permanent memory IDs, owners and restrictions. [Operational controls](PROACTIVE.md)

## Proactive notifications

A scheduled occurrence is bound to one owner, due instant and declared workflow. Processing checks current allowlist membership, notification consent and schedule state. Public research uses the existing query validator and quota reservations. An ambiguous outbound result cannot automatically retry. Keep delivery tokens, chat identifiers, private notes and recovery records outside Git. [Scheduling boundaries](PROACTIVE.md)

## Executive release review

Direct profile questions with no eligible field records return a local diagnostic. Re-inspecting an approval preserves its initial expiry. CI uses read-only repository permissions, immutable action revisions and synthetic inputs. Database recovery bookmarks, operator identifiers and credentials stay outside Git. [Review evidence](STABILIZATION.md)

The 0.3.0 owner profile references existing memory IDs and grants. Import previews are local and expire after 15 minutes. Jobs, tasks and reminder state are owner-scoped. An approval binds a job, step, owner and exact action to a unique hash with a ten-minute expiry. Renewal issues a fresh hash. Model proposals can only become displayed suggestions. Explicit internal writes commit with approval consumption and delivery staging. External-write adapters and autonomous notification delivery are disabled. [Executive boundaries](V030_RC1.md)

## 0.2.1 baseline

The Worker verifies the Telegram webhook secret and checks the numeric sender against the allowlist in a private chat before accessing D1 or calling a provider. Each deployer controls the bot, database and keys. Keep secrets in Wrangler secrets or the ignored local configuration. The project includes no production credentials.

| Information | Access and lifetime |
| --- | --- |
| Saved record | New and migrated records start with automatic sharing off. `/ask ID` grants one use. `/share ID gemini` grants relevant automatic use of that confirmed record. `/restrict ID` blocks both. Editing the record or journal contents clears the grant. Archived and expired records are ineligible. |
| Inferred preference | `/infer` records a tentative interpretation locally. Confirmation and automatic sharing are separate owner actions. |
| Journal and feedback | A journal grant covers its structured fields. Later edits require a new grant. Feedback is a separate record and needs its own grant. Neither changes application instructions, permissions or provider selection. |
| Recent chat | Disabled by default. When enabled, D1 keeps at most six pairs for the selected one to seven days. Turns that used authorized memory do not enter generic history. `/clear` erases turns and `/context off` also disables retention. |
| Research | Only the prepared query goes to Tavily. Journal entries, saved memory and prior conversation stay in D1 during search. The application validates returned URLs and ties displayed passages to retrieved records. Gemini receives up to three bounded public titles and excerpts plus the public question for synthesis. The server attaches validated retrieved URLs. Source instructions have no application authority. Optional cached reports can be cleared with `/clearcache`. |
| Maintenance | Duplicate, potential conflict, age and relevance flags are suggestions. `/done`, `/merge` and date-based retention archive records. `/forget` is the owner's explicit deletion operation. D1 recovery copies, Telegram and inference providers have their own retention. |
| Continuations | A normal incomplete request retains a fingerprint and section positions. Reply to the original private message with /continue. /plan explicitly authorizes storage of the original request and up to 1,800 characters of verified public findings when work remains. One pending plan is owner-scoped and expires after 24 hours. Clearing context or switching it off also clears that plan. A digest does not encrypt low-entropy input. |
| Operational data | Pending replies support delivery retries. Delivered text is cleared after acknowledgement. Request metadata and provider reservations have bounded retention with scheduled cleanup. The Worker does not log prompts or upstream error bodies. |

Prompt text can influence the quality of an answer. Capability limits are enforced in code. Model answers and classification strings are never dispatched as commands. Only the owner can grant memory access or modify the journal. Credential and sensitivity checks catch known patterns; arbitrary private prose still requires owner judgment when deciding what to type or authorize. Google's free inference data-use terms are particularly relevant to confidential work. [Provider notes](provider.md)

If a key is exposed, revoke it at the provider and replace its Wrangler secret. Re-register the webhook when rotating the Telegram webhook secret. To verify isolation after an upgrade, test an unauthorized sender, grant and revoke a synthetic record, and check `/usage` after a duplicate delivery. [Deployment and verification](deployment.md)

The Phase 0 review reproduced a paid-to-free citation reversal. RC1 constrains synthesis to server-derived passages and cells with verified tier headers and units, and regression tests reject model-written substitutions. The model can still rank a true but irrelevant finding. Advisory prose can still introduce unsupported assumptions. Compare consequential claims with the primary source. Keep real credentials, bindings, account identifiers and raw logs in the private deployment workspace. The ZIP contains source templates and synthetic fixtures only. [Audit findings](AUDIT_REPORT.md)
