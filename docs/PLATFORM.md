# JARVIS OS · Antigravity engineering brief

## Getting started

Use Windows PowerShell or a shell in the repository root with Node 24.19.0 and npm 11.17.0. Keep synthetic state separate from private operator files.

```sh
npm ci
npm run dev:web
```

Open the printed 127.0.0.1 URL in a private browser. Request local sign-in, then type yes at the terminal only for your own request. A session lasts 15 minutes. The local server simulates the upstream identity service with an ephemeral signing key, routes through the real assertion verifier, and uses an in-memory database with all 18 migrations. There are no real model responses. Ctrl+C destroys the lab state. To test deterministic chat try “Compute 93 minus 18”. Add a 20-minute task, check tasks and mark it complete. The microphone link is exclusive to the lab. Never use private or production data here.

## Reference UI and extension boundaries

Start in `src/web/client.ts`. The Worker serves authenticated GET /app, /app/ui.js and /app/ui.css. Replace those views as needed, keep the [HTTP contract](WEB.md). The app links to Access logout. Keep authentication upstream. Do not embed a client secret or implement a second identity system. Users on mobile should use the same browser origin. This is a responsive reference, without a service worker or offline storage.

| View | Integration |
| --- | --- |
| Chat | One POST per explicit send. Show the returned plain text, including limitations, provider details and continuation notices. Clear rendered history on navigation away. |
| Recent context | Call history on demand. Distinguish disabled consent from an enabled empty history. Turns using personal record attachments are deliberately omitted. |
| Memory | Show bounded active records as private owner data. A visible item does not imply permission for inference. Leave grant management on Telegram. |
| Tasks | Page through the state, use typed create/complete/cancel operations. Respect applied=false. Require confirmation for completion or cancellation. |
| Goals and plan | Render existing goals and saved planning state. No invented milestones, due dates or commitments. |
| System | Show capabilities, providers and usage separately. No auto-refresh. Configuration, resource reservations and successful calls are different facts. |

Use semantic controls, keyboard support, readable contrast, small-screen layouts and clear busy/error states. Preserve CSP and text-only rendering. Avoid sending private application data to analytics, browser persistence, service workers or prompt-based UI generation tools. For interrupted requests inspect server state. Do not auto-replay a mutation after reconnection.

## Browser voice experiment

The actual Telegram Ogg failure remains separate and speech stays suspended. This experiment has no Worker microphone endpoint or inference binding. Its five-attempt ceiling is local to one lab process. Local session authorization is required even for the WAV validator. Hold to capture, release to finish. Privacy and cost controls are deliberately independent of the production owner preference.

* [Microphone access](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) requires a secure browser context, explicit browser permission and an intentional user gesture. The local origin is 127.0.0.1. Browser device, permission and background-tab handling vary.
* [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static) would require runtime format selection across WebM/Opus, Ogg/Opus and MP4/AAC. The lab uses [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) to bound raw samples and [offline rendering](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext) to resample to 16 kHz mono. Samples are clipped before conversion to signed PCM16. No gain boost, external codec, Telegram file lookup or compressed container parser.
* The local server accepts canonical little-endian RIFF/WAVE only. Validate the 44-byte header, PCM format, lengths, channels, sample rate, byte rate, bit depth and sample alignment. Derive duration from the data. Accept 0.25–8 seconds and at most 256,044 bytes. Only duration and sample count return. Playback uses a local object URL revoked on clear or navigation. No capture or transcript is written to disk by the app.
* [Whisper large v3 turbo](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/) exposes audio input. Model acceptance of these exact bytes is unverified. [Aura 2 English](https://developers.cloudflare.com/workers-ai/models/aura-2-en/) can supply encoded audio. Existing Telegram sendVoice is transport-specific. A future authorized experiment must check shared neuron headroom, use separate explicit browser consent, isolate the public question, reserve cost before each call, and return a bounded private no-store audio response with manual playback and written fallback. Never forward raw owner views, ambient audio or private chat history. No claims about other languages.

## Rehearsal, deployment and recovery

1. Run the [verification commands](TESTING.md). Keep RC5.2 production and its private operator package untouched. Review Access plan, hostname ownership, allowed subject, real logout behavior, caching, direct-host rejection, browser security and resource limits using synthetic staging first. Use no billing upgrades.
2. Obtain explicit approval for a reviewed immutable commit and verified Worker recovery target before deployment. Authenticate with the local Wrangler CLI via browser. Inspect the existing account, Worker traffic, D1 binding, ledger through 0018, secrets by name, both cron triggers, webhook, owner grants, quota and recovery bookmark. Never run deploy from the public placeholder config. No migration is part of this change.
3. Reconstruct the approved build privately. Preserve the existing AI binding, fallback consent, scheduler and speech hold. Keep WEB_ENABLED=0 until the separate web gate passes. Run a local Wrangler dry run, compare binding inventories and stage data fingerprints. Use only the authorized existing deployment target. Verify Telegram health, authentication rejection, authorized commands, record preservation and delivery after any approved change.
4. For a web-only issue disable WEB_ENABLED, revoke Access sessions, and retain the original Telegram hostname. For a mandatory deployment failure follow the owner-approved Worker-only recovery procedure using the private record. Verify webhook, voice hold, cron triggers, bindings, permissions and application records again. Never restore the database as a code rollback. Old integer-only clients must not claim web keys. Existing release tags stay immutable.

## Troubleshooting

A 404 is expected when web access is disabled or the hostname is wrong. For 403 check the Access application, session, app audience, issuer, owner pins, fetch metadata and origin without printing JWTs. For 400 check the JSON fields, browser UUID and device clock. For 409 inspect pending work and saved state. A 429 is shared across transports. For lab audio check microphone permission, supported APIs, the duration cap and local session. If local Chrome is unavailable, set JARVIS_BROWSER to an installed Playwright channel. Browser binaries are not included.
