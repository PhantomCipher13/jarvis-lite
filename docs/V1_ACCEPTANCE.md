# V1.0 acceptance record · 13–14 December 2026

**Hold stable promotion.** The text-only release [31d92fdc](https://github.com/PhantomCipher13/jarvis-lite/commit/31d92fdce0d9e7636913d9b69a7e24872d64d2ec) is live. Its remote branch and annotated RC3 tag resolve to the same SHA. [Branch CI](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/49114705808) and [tag CI](https://github.com/PhantomCipher13/jarvis-lite/actions/runs/49114705696) passed. The subsequent comparison patch is local and unreleased. No additional migration, production change, new infrastructure or billing activation occurred during this review.

## Production versus rehearsal

| Gate | Evidence and remaining step |
|---|---|
| Production | Authenticated Cloudflare read confirmed the deployed RC3 version at 100% and existing D1 binding. Health returned 200 and 1.0.0-rc.3. The Telegram hook matched, with zero queued. Original rollout checks compared 30 table fingerprints across the switch, tested secret rejection, allowlist enforcement and one synthetic authorized delivery plus replay. The later owner-scoped read used only metadata. No job, commitment or new delivery was issued during this review. |
| Configuration | Schema 0018. Gemini primary, Tavily public research, secondary none. Voice and Calendar off, proactive paused, daily cleanup only. Five required secret names were verified during deployment. Preserve the existing private binding and secrets. Never deploy the all-zero public template. |
| Local | Node 24.19.0 passed strict TypeScript, 173 tests including the original 168, 18 routing fixtures, all 18 local migrations, Worker runtime and populated upgrade rehearsal. The initial rehearsal failed starting local Wrangler under a deep staging path. A shorter private JARVIS_REHEARSAL_ROOT passed the interrupted 0006, resume, data and integrity checks. |
| Execution | Isolated tests exercised job persistence, one-use approvals, retained research without repeated search, staged Telegram replay, notification consent, quiet periods, cancellation, ceilings, retry fences, voice fallback and Calendar. Android, live job completion, real Telegram audio, live Calendar revocation, scheduled Telegram delivery and production research continuation still require direct evidence. |

## Research evidence

The original comparison received two publisher searches and one model response. The Google excerpts were a clipped table and a question. Neither could support a finding. Of five retrieved records only IDs 3 and 4 survived filtering. The fixed JSON example referenced 1. The output failed validation. The raw rejected selection was not retained, so the exact bad field is unknown. No transport failure, contradictory evidence or exhausted generation was demonstrated.

The patch gives the model valid source and fact pairs, keeps original IDs, rejects duplicate identifiers and invalid selectors, and preserves exact quotation and publisher checks. A targeted billing query retains the requested subjects. Metering and plan eligibility are checked separately. The second diagnostic surfaced a video price and Studio UI conditions in a general API answer. The final guard excludes unrequested media and Studio usage evidence from both fresh and retained findings. A strict filter can discard mixed paragraphs. Keep the disclosure when coverage is missing.

| Synthetic question through local handler and live providers | Time | Outcome |
|---|---:|---|
| Original billing challenge, first patch retest | 4,394 ms | Partial. Both publishers cited. A particular Gemini model exception did not establish general pricing. |
| D1 and Supabase free database sizes | 7,079 ms | Complete. The three citations supported the distinct per-database, per-account and per-project scopes. |
| GitHub and Vercel commercial-use restrictions | 3,142 ms | No usable sources. No invented answer. |
| Gemini and Tavily billing units and pricing | 3,705 ms | Partial. Model-specific and mapping prices were inadequate for a general comparison. |
| Original challenge, second diagnostic | 4,436 ms | Partial. The general plan requirement remained unresolved. The final guard rejects both of these scope errors in retained evidence. |

Original [scorecard](PHONE_ACCEPTANCE.md) remains 11/12, or 11/13 with the first challenge. New unique comparisons scored 1/3. Combined distinct first attempts are **12/16 (75%)**. Counting both diagnostic repeats gives **12/18 (66.7%)**. These are reviewer judgments against the questions, not a human owner score or a statistical estimate. Do not score a 200 response as correct. The three source links in the complete case correspond to [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [Supabase database size](https://supabase.com/docs/guides/platform/database-size) and the [per-project change](https://supabase.com/changelog/33121-relaxing-database-size-limit-on-free-plan-0-5-gb-database-size-per-project). Other answers demonstrate that a valid citation can still be too narrow. No general citation accuracy percentage is established.

The five new attempts used nine basic Tavily calls and four Gemini calls. All 13 returned HTTP 200. Gemini reported 1,966 input and 208 output tokens. The final guard was subsequently exercised in the separate recovery case below. Keep the separate private evaluation export and the original failures for comparison. Avoid replaying searches merely to raise the score.

### Additional recovery challenge · 14 December

A new public Workers AI versus Tavily Search comparison exercised the final patch through the local Telegram handler, with a synthetic owner, two live Tavily calls and a deliberately simulated first Gemini 503. The first turn retained evidence in 5,170 ms. After advancing the local cooldown, `/continue` used one real Gemini call and no additional search. Recovery took about 1,013 ms, for 6,183 ms overall. The result correctly identified a missing Tavily billing unit. The response was partial even though continuation worked. No production failure or Telegram delivery was induced.

Counting this additional challenge conservatively gives 12/17 distinct cases (70.6%) and 12/19 including both diagnostic repeats (63.2%). This deliberately interrupted case is separate from the original benchmark. Across all six new research attempts there were 11 actual searches, five actual Gemini calls, 2,438 reported input tokens and 288 output tokens. All 16 real HTTP attempts returned 200. The simulated 503 is separate. A missing restriction or price still counts against completeness. Check [Tavily Search credits](https://docs.tavily.com/documentation/api-credits) and [Gemini billing requirements](https://ai.google.dev/gemini-api/docs/billing) directly for decisions.

GitHub and public health were checked again on 14 December. Both RC3 runs still passed, the health header matched RC3 and the registered Telegram endpoint had an empty queue. The private deployment and D1 checks above are from 13 December. Wrangler needs reauthentication for another private check. The Tavily usage endpoint showed 26 of 1,000 credits with zero pay-as-you-go use before this recovery test. Provider dashboards can lag.

## Isolated Workers AI acceptance

The account model catalog listed all three [configured models](VOICE_CALENDAR.md). Using a synthetic owner and local database, the existing registry received a simulated Gemini 503 then invoked Cloudflare via REST through an isolated adapter. It correctly deduced that an empty blue box cannot contain a book. No production grant or binding was installed. One answer does not establish broad reliability. The model reported 94 input and 21 output tokens, 6.81 neurons against 28 locally reserved. The REST response headers arrived in 1,069 ms.

| Speech fixture | Time | Result |
|---|---:|---|
| Aura 2 English, Draco | 342 ms to headers | Generated a 17,568-byte MP3. Naturalness awaits listening. |
| Whisper, generated English | 3,561 ms to headers | Recovered all words of a 2.928-second planning request. |
| Whisper, synthetic Hindi | 3,853 ms | Incorrect English meaning. |
| Whisper, synthetic Gujarati | 5,665 ms | Garbled phonetic output. |
| Whisper, mixed Hindi and English | 4,086 ms | Lost the requested day. |

The last three timings include reading the JSON. These eSpeak NG fixtures use synthetic WAV audio and automatic language detection. They are not human Telegram Opus samples. One of four preserved the intended meaning. Keep voice off. English-only synthesis was tested. Real human multilingual accuracy is unknown.

The Workers dashboard confirmed Free. It showed 114.67 neurons used of 10,000, matching six requests in account analytics. Approximately 9,885.33 remained at observation time on 13 December. The meter resets at 00:00 UTC. Other workloads can consume this shared allowance. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [data handling](https://developers.cloudflare.com/workers-ai/platform/data-usage/) apply. Stateless inference does not authorize sharing private data. Preserve the fresh public envelope and explicit consent. The Tavily dashboard showed Researcher with pay-as-you-go off. AI Studio showed a Free tier project. The exact production key-to-project association needs owner confirmation. Recheck dashboard usage before activation. Account telemetry can lag, and a local reservation is not a bill.

## Promotion and rollback

1. Use the [owner checklist](TELEGRAM.md), compare current dashboards, and score fresh public questions without dropping failures. Obtain explicit owner acceptance of the stable scope and the exact candidate SHA. Optional services can remain off.
2. For a patch release, verify remote refs and CI for the new SHA, then refresh the private preflight, limits, binding, D1 bookmark and rollback target. Obtain explicit authorization before any production write. No schema change is needed. Recheck traffic, health, webhook, retention and permissions afterwards.
3. Discard the local patch by switching a clean checkout back to the annotated RC3 tag. Production already runs that tag. The recorded RC1 Worker-only rollback applies to a mandatory RC3 deployment failure only. For a future rollout record RC3 as the prior target and agree on rollback authority anew. Never restore D1 or replay uncertain sends as part of a Worker rollback.
