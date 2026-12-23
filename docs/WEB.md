# V1.1 owner API · development only

The restricted Telegram deployment remains on RC5.2. No web hostname, subscription or identity has been provisioned. This branch's web switch defaults to off.

## Trust boundary and owner setup

Use a separate HTTPS hostname on an existing Cloudflare-managed domain. Confirm the [Zero Trust Free plan](https://www.cloudflare.com/plans/zero-trust-services/) and eligibility in the owner's account. Stop if provisioning requires a purchase. Keep the original bot webhook and Calendar callback outside this application. The original workers.dev hostname must never be accepted as a second browser origin.

1. Create a self-hosted [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/) application for the entire dedicated hostname. Require one exact identity through an MFA-protected identity provider. Do not add bypass or service-auth policies. Set application and policy sessions to at most one hour and enable Secure, HttpOnly and a compatible restrictive SameSite policy. Disable caching for the entire host.
2. Collect the team slug, application audience and verified owner subject privately. Use the [application token fields](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/application-token/) or the protected Access identity page. Never paste a token into an online decoder. Pin the exact email AND subject. Removing or re-adding a user may require a fresh mapping.
3. Configure private Worker settings WEB_ORIGIN (canonical HTTPS origin, no slash), ACCESS_TEAM (slug only), ACCESS_AUD, ACCESS_EMAIL, ACCESS_SUB and WEB_OWNER_ID (one existing canonical D1 owner in TELEGRAM_OWNER_IDS). Keep mappings and credentials out of source, assets and browser storage. Leave WEB_ENABLED at 0 until separate deployment approval. Do not attach a public asset route that bypasses the Worker.
4. The Worker [validates the signed Access assertion](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) on each private request with jose, the fixed team key endpoint, RS256, issuer, audience, application type, time window and owner pins. A missing claim, key lookup failure, expired token, alternate host or removed owner fails closed. Cached signing keys live up to five minutes. The identity email header alone has no authority.
5. Access owns session renewal and [logout](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/). Revoke there and disable WEB_ENABLED for an emergency hold. The Worker has no refresh token, local password or session database. A valid stolen bearer assertion can be reused until invalidated. The proxy policy, short session, exact hostname and protected device remain necessary. Verify denial on direct host aliases before accepting any rollout.

## API contract

POST to `/api/v1/<operation>` over the same origin. Supply JSON, `Content-Type: application/json` and `Idempotency-Key: <13-digit Unix milliseconds>.<lowercase UUID v4>`. The browser supplies Origin, Sec-Fetch-Site same-origin and the Access session. No CORS. Use a new ID only for a new action. Five-minute clock tolerance. Maximum body 16 KiB, chat 3,000 characters. Extra input keys including owner IDs are rejected. Use {} for no arguments.

| Operation | Body fields | Success JSON |
| --- | --- | --- |
| chat | text | text, applied |
| history | none | enabled, messages in chronological order, at most six retained pairs |
| memory | optional page, starting at 1 | items up to 10 active unrestricted owner records. Sharing is a separate grant |
| tasks | optional page | items up to 15 with id, title, priority, status, minutes, due, project |
| tasks/create | title, optional minutes (1–1440), priority (low, normal, high) | text, applied |
| tasks/complete or tasks/cancel | positive integer id | text, applied |
| goals | optional page | text, applied |
| planning | none | settings and last saved plan or null |
| providers, usage or capabilities | none | text, applied |

For task commands check applied. A domain refusal can return 200 with applied false. Never infer a write from generated text. Chat permits questions and /plan, /continue, /trace, /research and /decide. Task writes require the typed endpoints. Manage grants, schedules, jobs and integrations via the authenticated bot. No model gets unrestricted access to the owner views.

Errors carry a fixed error label. Handle 400 validation, 403 session or origin rejection, 404 unavailable, 409 busy or duplicate, 413 size, 415 media type, 429 shared budget and 503 uncertain outcome. On busy retry later with the same key. On duplicate, disconnect or uncertain delivery inspect current state. Never resubmit a mutation automatically with a fresh ID.

## Storage and cost

Telegram uses nonnegative integer update IDs and scheduler runs use negative integers. Existing non-STRICT SQLite columns with INTEGER affinity store nonnumeric web-prefixed keys as TEXT. Never coerce them to numbers or compute identity from MAX(update_id). Preserve this distinction if introducing STRICT tables. No migration is required. A local compiled D1 check exercises the mixed keys. The database assigns independent numeric delivery IDs used as record IDs.

An atomic conditional insert admits only a fresh key with no active owner lease and remaining capacity. Every valid private API operation, including reads, uses the shared 12/minute and 90/UTC day limit. Telegram revocation remains available. Web responses are not cached for replay. Changes and terminal delivery state commit together. An interrupted operation consumes its key and cannot automatically resume. The eight-day cleanup window exceeds request freshness. Do not poll dashboards. Invalid requests still incur network and Worker overhead. Use Access policies and available edge controls before opening any route.
