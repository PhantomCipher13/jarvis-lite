# Voice and Calendar operator guide

## RC5.2 voice intake · restricted production

The actual Telegram microphone test returned `[V-OGG]`. One written reply completed. The ledger showed one listen reservation, zero reasoning and synthesis attempts and no new conversation history. The operator disabled speech and verified the same source, unchanged application records, text health and scheduler settings. Do not repeat the test or change owner grants.

### Reproduction requirements

In RC5.2 the OGG stage starts after the exact byte count check and includes base64 conversion before the AI stage. A generic exception in this interval also produces the same notice. Reproduce against the original file locally before changing validation. Inspect only container metadata. Keep the file outside Git. Do not reuse speech in a fixture.

* [RFC 3533 §6](https://www.rfc-editor.org/rfc/rfc3533.html#section-6) defines capture, flags, stream sequence, serial and segment tables. Check the first rejected page and compare its continuation bit with the prior lacing. A packet ending on a multiple of 255 requires a terminating short segment, which can be zero.
* [RFC 7845 §§3–4](https://www.rfc-editor.org/rfc/rfc7845.html#section-3) covers header and audio packets, pre-skip and final granules. Distinguish an empty EOS page, a missing EOS marker and an unfinished packet. A decoder may tolerate an incomplete file.
* [RFC 6716 §3](https://www.rfc-editor.org/rfc/rfc6716.html#section-3) constrains Opus packet duration independently of container timing. Preserve frame counting even when a decoder accepts the bytes.
* The [Telegram Android native recorder](https://github.com/DrKLO/Telegram/blob/master/TMessagesProj/jni/audio.c) has distinct finalization paths. The legacy JNI writer derives the end flag from the submitted buffer length. The context recorder flushes the tail and accounts for lookahead before marking the last packet. The installed recorder path and the failed file's final structure are unknown.

Release requires the exact rejection site, independent local decode result where available, a speech-free regression derived from the observed structure, malformed-input tests, full CI and fresh authorization.

RC5.1 acknowledged three independent updates. Each reserved transcription once, delivered one written part, cleared the staged reply and created no reasoning call, synthesis attempt or new chat turn. The observed request windows showed no metered speech inference. Earlier validation or a failed service request remains possible. The generic error omitted the stage, and no recording was retained for diagnosis. **The exact live cause is unresolved.** Multiple occurrences of the same error do not establish replay.

The [Telegram Bot API](https://core.telegram.org/bots/api#file) permits optional file size metadata and [multiple valid identifiers](https://core.telegram.org/bots/api#sending-files) for a file. Require the authenticated voice update's size. A different download ID requires the same stable unique ID. Any returned size must agree, and actual downloaded bytes must exactly match the declared size. Use only the fixed Telegram host, no redirects and an allowlisted voice path. The [voice duration](https://core.telegram.org/bots/api#voice) is an integer. Independently check decoded frames and the normalized last granule with the existing one-second tolerance.

The [Opus framing specification](https://www.rfc-editor.org/rfc/rfc6716.html#section-3.2.5) bounds packet duration. [Ogg Opus timing](https://www.rfc-editor.org/rfc/rfc7845.html#section-4.5) permits a nonzero origin on the first completed audio page. Carry only that bounded offset through the stream. Later nonfinal granules must match decoded samples and the final page can trim only within that page. Keep the 30-second, 384 KiB and 120 ms per packet ceilings. Neither reproduced compatibility issue is proof about the owner's recording.

### Private chat troubleshooting

Report the bracketed code only. A rejection must not replay an external call. Do not retrieve recordings, message text or upstream bodies for diagnosis.

| Code | Where processing stopped |
|---|---|
| V-CONSENT, V-BUDGET | Owner grant, operator switch, operation budget or existing reservation. Check `/voice` and `/usage`. |
| V-GET, V-META | Telegram file lookup or response parsing. |
| V-ID, V-SIZE, V-PATH | File identity, declared size or path not accepted. Never bypass these checks. |
| V-DOWNLOAD, V-READ | Download failure or incomplete, oversized or unreadable response. |
| V-OGG, V-OPUS, V-TIME | Ogg pages, Opus packets or timing disagreement. |
| V-AI, V-TEXT | Speech service call failed or transcript unusable. |
| V-DEADLINE, V-OTHER | Time exhausted or unexpected local handling failure. |

The authorized RC5.2 trial is complete. Keep speech disabled until a new release is explicitly approved. No database restoration is part of voice recovery.

## Previous deployment

RC5.1 passed the core production checks before the English speech switch was enabled. The voice grant remains owner-controlled. The registered models are Whisper large v3 turbo and Aura 2 English. Send an Ogg Opus voice note of at most 30 seconds and 384 KiB. Only use synthetic public content for acceptance. Audio is processed transiently by the Worker and transmitted to Cloudflare for transcription. Telegram retains its own chat media. Do not promise local-only audio handling, perfect recognition or reliable multilingual use. [Owner checklist](PHONE_ACCEPTANCE.md)

## RC5.1 controlled acceptance

**First live attempt failed at transcription.** The written error arrived. There was no model reservation for reasoning, no synthesis attempt and no new conversation row for this update. Do not call a text error a successful spoken answer. The deployed handler deliberately groups file lookup, download, validation and recognition errors into the same response. A listen reservation confirms admission only. A generic synthesized acknowledgement also differs from a spoken answer.

For diagnosis inspect only non-content metadata, the delivery cursor, aggregate usage and provider outcomes. Do not fetch private recordings or log Telegram URLs. An isolated synthetic Ogg Opus sample passed the release validator. An initial REST transcription probe was incomplete. The second synthetic probe returned the expected words and a recognized public prefix in 5316 ms. This does not confirm the production Telegram path. Preserve the size, format, duration, permission and privacy gates.

Verify the precise corrected runtime, opt-in gates and account headroom first. A successful rollout must preserve fallback and proactive dispatch. After approval the owner sends `/voice both` and records “Public voice question, what is gravity?” as a short English Telegram voice note. Confirm spoken content, written reply and one delivery privately. Do not send a second note to test duplicate suppression. Check aggregate attempts, usage and delivery cursor, then verify `/voice off` when ending the trial. Keep live results separate from simulated recovery. The historical hold below applies to RC5.

## RC5 English trial on hold

The live Aura English → Whisper large v3 turbo synthetic loop returned the right words twice. The second probe confirmed a period between “Public voice question” and the question. The tagged handler accepted commas, colons, dashes and spaces but missed that period. A missed prefix can enter ordinary chat, where prior opted-in turns may be attached. No production owner voice data was used in these probes. Audio was processed in memory. Keep the operator voice switch off.

The local fix accepts sentence boundaries and asks for clarification when a recognized public voice prefix lacks a usable question. Verify with history already populated, written delivery, audio, replay and failed synthesis. Misrecognition of the words themselves remains possible. After hosted CI, explicit approval and fresh headroom checks, enable only the approved configuration. The owner must then send `/voice both` and one short English public question as a Telegram voice note. Check both outputs privately and compare attempt counts with aggregate usage. A speech reservation proves an attempt only. Use `/voice off` to revoke. Do not claim Hindi, Gujarati or mixed-language reliability.

## RC3 setup and troubleshooting

Keep each switch off until its own approval. The [isolated REST trials](V1_ACCEPTANCE.md) did not install a Worker binding. Check the [Cloudflare dashboard](https://dash.cloudflare.com/) for Free and available neurons first. The pinned [Llama](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/), [Whisper](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/) and [Aura English](https://developers.cloudflare.com/workers-ai/models/aura-2-en/) models answered synthetic requests. This does not establish Telegram delivery or multilingual accuracy.

- For public fallback only, obtain an approved deployment with the existing AI binding, Gemini primary, SECONDARY_INFERENCE set to workers-ai and WORKERS_INFERENCE_ENABLED set to 1. Verify `/providers` before the owner opts in with `/providers on`. Use a standalone public question. Do not inject primary failures into production. Revoke with `/providers off`. Never transfer private memory, history or Calendar data.
- After separate voice approval enable VOICE_ENABLED with the AI binding. Keep public inference consent separate. Start with `/voice text`. Send a short non-confidential planning request in English and check meaning. Only then try `/voice both` and check playback and the written reply. Use `/voice` to compare reservations. Private answers can produce a safe spoken cue. If speech is missing, keep the text, do not repeat a write, and check `/voice off`. Keep unverified languages away from real commitments.

### Read-only Google setup

1. In the existing intended [Google Cloud project](https://console.cloud.google.com/) open APIs & Services → Library → Google Calendar API. Enable only when approved and no billing activation is required. In Google Auth Platform → Branding enter the private app name and support contact. Under Audience choose the permitted audience. For External Testing add only the owner as a test user. Under Data Access request only `https://www.googleapis.com/auth/calendar.freebusy`. [Google consent configuration](https://developers.google.com/workspace/guides/configure-oauth-consent) · [FreeBusy scopes](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query)
2. Under Clients reuse the intended web client or, if separately approved and missing, create one Web application client. Register the exact existing Worker HTTPS origin followed by `/calendar/callback` with no trailing slash, query or fragment. Do not add a localhost redirect. Keep downloads outside the repository. [Google client setup](https://developers.google.com/workspace/guides/create-credentials)
3. After separate production authorization use private, interactive Wrangler prompts for the three secret names below. Check log redaction before OAuth. Never paste secret values, proofs or callback URLs containing codes into chat. Verify the same URI in CALENDAR_REDIRECT_URI. No event read or write scope is needed.
4. Use the private chat confirmation described below. Test a known busy interval against a free one using `/today YYYY-MM-DD HH:MM-HH:MM`. Confirm no overlapping suggestions and no event details. Recheck after token expiry. If disconnected or refresh fails, use manual commitments and reconnect only with consent. Send `/calendar disconnect` and verify removal in [Google Account connections](https://myaccount.google.com/connections). Confirm subsequent planning falls back to manual commitments. The complete secret set is absent in production, so no live Google grant, refresh or revocation is claimed.

## RC1 handoff · 6 December 2026

| Local checkpoint | Verification |
| --- | --- |
| v0.4.0 baseline 418fe933 | 127 regression tests |
| Voice pass 897f4631 | 130 tests and 18 routing fixtures |
| Calendar pass 48576305 | 132 tests and 18 routing fixtures |
| Unified candidate v0.5.0-rc.1 | 136 tests and 18 routing fixtures. Strict TypeScript and bundled workerd passed. Dry-run bundle 255.96 KiB, 75.97 KiB gzip. |

Fresh local D1 recorded all 16 migrations. A populated 0013 fixture preserved owner record 16, its restriction and existing notification settings. Synthetic integration tests exercised a voice request to fit a client website and an academic assignment into a calendar-aware evening plan, using one transcription, one authorized free/busy query, one synthesis and zero Gemini calls. A separate public voice question exercised an isolated Gemini answer, synthesis failure and delivery retry with one model reservation. The workerd smoke exercised PKCE callback, replay rejection, exchange and planning via intercepted Google HTTP. No live speech, Google account, Telegram or Android result is claimed.

The owner will publish the local branch `feature/v0.5.0-voice-calendar` and annotated tag `v0.5.0-rc.1`. Both pass checkpoints are ancestors of this branch. The existing read-only CI workflow runs on push. The owner's remote check returned “Repository not found.” Confirm access to the intended private repository before pushing. From the Git root run `git push --atomic origin refs/heads/feature/v0.5.0-voice-calendar refs/tags/v0.5.0-rc.1`. Verify with `git ls-remote origin refs/heads/feature/v0.5.0-voice-calendar "refs/tags/v0.5.0-rc.1^{}"`. Both commit IDs should match the local RC tag target. ZIPs and checksums are separate local release artifacts.

### Deployment and rollback

1. Before any rollout, confirm hosted CI and verify Workers Free, Workers AI eligibility and account headroom. Recheck the existing Worker version, triggers, D1 binding, webhook and secret names. Privately record the active version, trigger configuration, current migration ledger (`wrangler d1 migrations list DB --remote`) and recovery bookmark (`wrangler d1 time-travel info DB`, which targets remote D1 in the pinned Wrangler version). Production was last observed at 0004 on December 2. This release made no remote changes.
2. An upgrade from 0013 needs 0014, 0015 and 0016 in order. From 0004 it also needs 0005–0013. Rehearse the complete pending sequence before requesting explicit authorization. Keep the existing private binding IDs, credentials, owner allowlist and notification settings. Preserve the prior [proactive upgrade and rollback precautions](PROACTIVE.md).
3. After separate authorization, apply the required migrations and deploy with optional integrations disabled. Verify owner-only text, existing data and webhook first. Activate an integration only after account and owner approval. Its owner preference or OAuth grant is a separate gate.
4. For rollback, disable both integration flags and revoke grants while the candidate is available. Route traffic to the privately recorded previous version, preserving the D1 schema and newer owner records. Follow the proactive trigger rollback procedure if the target predates the proactive scheduler. Recheck health, webhook and owner commands. A database restore requires separate review of newer writes. For a local return to the original baseline use `git switch --detach v0.4.0-rc.1` from a clean checkout.

### Bounded live acceptance after authorization

Use one short synthetic note per language initially. For English, ask to list open tasks. For Hindi use “आज की योजना क्या है?” and for Gujarati use “આજનું આયોજન શું છે?” For a mixed-language note ask “આજે what is the plan?” Compare the actual transcript to the intended words in an owner-supervised synthetic trial before scoring recognition. The English deterministic command grammar and English speech output are separate from Whisper recognition. Avoid sharing private audio. Record outcome, elapsed time and actual account usage separately from reservations.

Create a synthetic busy block in a test calendar the owner controls, authorize availability, and request a dated evening plan containing two recorded tasks. Compare busy times, buffer, task order and deferrals against the fixture. Repeat with an all-day event, a recurring event and a cancelled occurrence. Disconnect and verify manual planning. Verify Telegram text and optional voice from Android with the laptop off. These are pending live acceptance checks.

## Google Calendar

The checked-in Worker has Calendar disabled. For a separately authorized rollout, use the existing Google project or a dedicated approved OAuth web application. Verify Calendar API eligibility without activating billing. Enable Google Calendar API, register the intended owner as an external Testing user if applicable, set the exact HTTPS redirect URI to the existing Worker's `/calendar/callback` path and request only `https://www.googleapis.com/auth/calendar.freebusy`. Verify that edge logs, traces and analytics omit callback query strings, tokens and private request bodies before activation.

Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `CALENDAR_ENCRYPTION_KEY` privately with Wrangler secret prompts. The encryption secret is an independently generated 32-byte random key encoded in base64. Retain it in the owner's secret manager. Configure `CALENDAR_REDIRECT_URI` and `CALENDAR_ENABLED=1` only in the approved deployment config. Disconnect existing grants before replacing the encryption key.

Type `/calendar connect` privately, check the selected Google account and authorize the free/busy scope. Type the confirmation from the callback page into the same owner's chat within ten minutes. State and proof are single-use. PKCE protects the code exchange. Codes and refresh tokens are encrypted with AES-GCM and bound to the owner and purpose. A short-lived access token may also be cached encrypted to fit transcription, a Calendar lookup and synthesis into the three-call budget. The Worker expires it at least a minute early. External Testing refresh tokens commonly expire after seven days. Reconnect when prompted. `/calendar disconnect` erases the local grant and attempts Google revocation. If Google cannot confirm, remove the connection in the Google Account dashboard.

`/today`, `/replan` and the interactive `/briefing` consult only the primary calendar for one local day. Google expands recurring events and accounts for cancellations and busy all-day events in free/busy. The Worker never requests titles, descriptions or attendees. It clips intervals to the day, preserves a buffer and defers tasks that do not fit. Manual commitments remain available if Google fails. Clock-change dates retain the planner's conservative handling. Scheduled briefings keep their zero-provider contract. A plan lookup reserves up to two HTTP calls, including refresh, with 16 Calendar calls per owner per UTC day shared with token exchanges and revocation attempts. [Google free/busy](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query) · [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)


## Telegram voice

Voice is off by default. Before enabling it, verify the existing account is eligible for Workers AI Free, check other account workloads and quotas, and obtain owner authorization. Keep billing on Free. Configure an AI binding named `AI` and `VOICE_ENABLED=1` in the private deployment config only. The checked-in config enables neither. Voice notes are sent to Cloudflare after webhook and owner authentication, private-chat checks and individual opt-in.

Send `/voice` for status and today's reservations. Use `/voice text` for transcription with written replies, `/voice both` for a spoken cue and full writing, or `/voice spoken` for audio-only when the complete answer is safe to speak. Use `/voice off` to revoke. The owner can still type ordinary commands. A spoken task creation proposes an internal job. Review the displayed payload and authorize through the normal typed flow.

Each note must be Ogg Opus, at most 30 seconds and 384 KiB. The Worker checks container framing, stream identity and duration before transcription. Raw audio stays in request memory. Telegram retains its own messages under its service policies. Transcripts enter the normal text privacy and retention rules. Cloudflare receives the note for Whisper inference. Aura-2 English uses its stock Draco voice. Ordinary personal requests use safe spoken cues, task counts and eligible short acknowledgements. For a conversational spoken answer, say “Public voice question” followed by a non-confidential question. This path authorizes a single standalone question to Gemini, attaches no history or records, and can speak a short plain-English reply. Longer answers and technical material stay written. This keeps private records, citations and technical detail in the written reply. No individual voice is cloned.

Speech attempts share the per-update provider allowance. Across owners, a conservative fixed local ceiling of 2,500 estimated neurons per UTC day covers this Worker's speech reservations. Attempts, including uncertain outcomes, count once per update and direction. Telegram transport has separate fixed call and byte bounds. Other Workers can consume the same account allowance. The application cannot measure account-wide billing or cancel a provider operation already accepted. Consult the provider dashboard before activation.

The December 6 preflight established provider capabilities. Local verification uses synthetic Telegram updates, audio framing and speech responses. English task routing was exercised with a substituted transcript. Live English transcription accuracy, spoken delivery, accent and Hindi, Gujarati or mixed-language recognition require separate consent and a handset trial. [Whisper model](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/) · [Aura-2 model](https://developers.cloudflare.com/workers-ai/models/aura-2-en/)
