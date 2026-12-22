# Local and hybrid inference implementation plan

## Day 3 outcome · 22 December 2026

**Keep local routing off.** The authorized 1.5B trial used the existing CPU-only installation, a private model directory, disabled Ollama cloud features and synthetic text. The standalone service pulled [Qwen2.5 1.5B](https://ollama.com/library/qwen2.5:1.5b) after the 5 GiB memory check passed. Ollama stored a wrapper manifest with the original manifest as a separate layer. The original pinned SHA-256, wrapper contents, individual layers, config and digest returned by the service all matched. The API port was closed after the trial.

| Frozen case | 1.5B first content ms | Elapsed ms | Grade |
|---|---:|---:|---|
| Exclusion | 2187 | 2222 | Exact |
| Uncertainty | 218 | 308 | Exact |
| Planning | 273 | 361 | Three tasks instead of two |
| Second word | 171 | 967 | Correct word with unwanted prose |
| Hindi | 492 | 581 | Six instead of five |
| Gujarati | 729 | 4653 | Repeated the question without the answer |
| Structured addition | 262 | 871 | Valid schema, three instead of seven |
| Structured subtraction | 194 | 863 | Valid schema, five instead of zero |

| Frozen eight | 0.5B original | 1.5B |
|---|---:|---:|
| Exact | 1/8 | 2/8 |
| Semantic, reviewer | Original text unavailable | 3/8 |
| Initial model load ms | 1093 | 1833 |
| Warm median first content / elapsed ms | 223 / 455 | 262 / 863 |
| Warm median tokens/s | 52.8 | 22.15 |
| Sampled peak working set MiB | 530 | 1137 |
| Minimum available MiB | 2814 | 4288 |
| Mean system CPU including checks | 36% | 26% |
| Median system CPU during prompts | 67% | 55% |

Warm statistics use seven prompts. OS file cache may have been warm. Foreground workload and sustained paging were unverified. The 1.5B session including the additional skill prompts peaked at 1164 MiB, reached 4188 MiB free and reported zero VRAM. Neither model passed the existing six-exact-answer gate.

**Held-out skills.** Each capability had two new examples per model. Both rewrote two sentences correctly. Both summaries retained the requested facts, but 0.5B exceeded the second word limit. Extraction scored 1/2 for 0.5B and 2/2 for 1.5B. Both scored 0/2 on classification. Two positive examples cannot establish dependable local routing. Keep finance, decisions, permissions, scheduling, research and tools outside the models. No local adapter or hybrid transport was added.

The 1.5B model finished every prompt. The earlier 0.5B Hindi and Gujarati text prompts still failed at 256 tokens with repetition. The original grades stand. The two days' results are separate. Day 3 generated 151 frozen and 94 skill tokens on 1.5B, plus 109 skill and 512 diagnostic tokens on 0.5B. No other models were downloaded.

The local feasibility trial is separate from the future companion protocol. Keep [the provider contract](provider.md) and [privacy rules](SECURITY.md) in force. The benchmark never reads the Worker database or uses Telegram.

## Measured result · Qwen2.5 0.5B

**Do not route requests to this model.** [Ollama 0.40.25](https://github.com/ollama/ollama/releases/tag/v0.40.25) ran locally using the CPU files from the official Windows x64 standalone archive. Its SHA-256 matched the release metadata. The [0.5B model](https://ollama.com/library/qwen2.5:0.5b) manifest and every layer matched their expected digests. No larger model was downloaded.

The first attempt returned one nonmatching answer and stopped when the model runner announced a second loopback port. An empty preload identified the internal localhost listener. Managed mode now distinguishes that high port from the API and checks the reachable interface set for both. The following is the completed eight-prompt trial with unchanged scoring, a fresh model process and potentially warm OS file cache.

| Case | First content ms | End-to-end ms | Generated tokens | Tokens/s | Exact result |
|---|---:|---:|---:|---:|---|
| Exclusion | 1408 | 1423 | 2 | 105.26 | Miss |
| Uncertainty | 186 | 225 | 3 | 75.86 | Miss |
| Planning | 223 | 267 | 3 | 68.15 | Miss |
| Second word only | 133 | 193 | 4 | 64.75 | Miss |
| Hindi | 412 | 2895 | 128 | 51.50 | Length limit |
| Gujarati | 661 | 3062 | 128 | 52.80 | Length limit |
| Structured addition | 239 | 455 | 10 | 46.16 | Correct |
| Structured subtraction | 148 | 529 | 10 | 26.18 | Schema valid, wrong value |

Model load took 1093 ms on the first request. The seven warm requests had median first content 223 ms, median elapsed 455 ms and median throughput 52.8 tokens/s. Very short outputs make rate estimates noisy. Peak sampled aggregate working set was 530 MiB, available RAM reached a low of 2814 MiB and reported VRAM was zero. System CPU averaged 36% including listener checks. Median system CPU during requests was 67%. Paging counters and a representative foreground application inventory were unavailable.

Only 1/8 passed exact matching against the required 6/8. Both required reasoning grades failed. Exact matching can reject formatting alone. Three unscored diagnostic prompts showed why automatic routing is unsafe. The model gave a correct exclusion without the requested explanation, accepted an infeasible 65-minute plan in 60 usable minutes and rewrote a short sentence correctly. No adapter was implemented. A future trial needs separate model approval and a new measured pass. Stop the dedicated server after testing and keep the cloud deployment independent.

### Isolated Windows standalone trial

The earlier instructions below describe the original trial. For a separately approved reproduction with an installed model, the managed command also accepts `qwen2.5:1.5b`. Append `day3` after the trial directory for the frozen eight, eight skills and up to two length-only diagnostics. For 0.5B the `previous-limits` selection runs only skills and the two historical truncations. The default remains the frozen eight. Output includes synthetic prompts and answers. Store it privately. These cases are no longer unseen.

The [official standalone Windows CLI](https://docs.ollama.com/windows) can run without the tray service. Use the CPU runtime from a verified release outside Git. Confirm the ZIP SHA-256 against the official release and record the extracted executable hash privately. The managed trial directory contains `runtime/ollama.exe`, its runtime libraries and `models/` with the approved pinned 0.5B manifest and verified blobs. Do not put these files or any account credentials in the repository. The benchmark has no download action.

Use `node scripts/local-feasibility.mjs --check` for offline checks. For an authorized standalone trial set `OLLAMA_HOST=127.0.0.1:11434`, `OLLAMA_NO_CLOUD=1` and `JARVIS_OLLAMA_EXE_SHA256` to the independently recorded lowercase executable digest. From the repository run `node scripts/local-feasibility.mjs qwen2.5:0.5b --approved-synthetic --managed PRIVATE_TRIAL_DIRECTORY`.

Managed mode is for sessions without system socket-table visibility. It refuses an occupied trial port, verifies the executable digest and starts a dedicated child process with a private home and a small environment allowlist. It requires the child's loopback startup announcement and checks connections to the trial port on this machine's assigned IPv4 and IPv6 addresses. Only IPv4 loopback may accept connections. Unexpected errors, timeouts or unverified startup stop the test. It rechecks before every synthetic request and checks shutdown. These observations cannot prove reachability from every external network.

The [Windows job](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects) meter samples the dedicated CLI and subsequent runners every 300 ms. Peak summed working sets may miss brief spikes or double-count shared memory. The average system CPU includes safety checks between prompts. Use per-prompt system CPU for the active generation window. First content time is client-observed, while reported load time and throughput use the [Ollama chat API](https://docs.ollama.com/api/chat). Aggregate app metrics and synthetic grades are sufficient for review. Keep raw server diagnostics private.

## Laptop readiness

### Operator procedure for the first trial

Installation and model download require prior approval. No local provider is part of RC4. Use a Windows user session with normal development applications still open. Confirm local memory pressure and paging in Task Manager. Record only aggregate values. The benchmark has no pull or install action.

1. Obtain the stable Windows installer from [Ollama](https://ollama.com/download/windows). Check the Windows signature and publisher before execution. Follow [Windows setup](https://docs.ollama.com/windows). Use a per-user install. Do not grant network exposure. Quit the tray service and check that port 11434 has no existing listener. Do not terminate an unrelated service.
2. Set the following process environment in PowerShell before launching a dedicated server. Keep the tray service closed. Use the same first three lines in a second PowerShell for the test. Inspect `netstat.exe -ano | Select-String ':11434\s'` and the server's cloud-disabled startup status privately. Require exactly one listener on `127.0.0.1:11434`. Stop for any other listener, extra origins or an unidentified service. Windows [netstat](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netstat) has separate TCP and TCPv6 filters. The benchmark checks both before discovery and before each prompt. It does not configure the service or firewall. Do not publish logs. Preserve the loopback and cloud-disabled settings for any later startup.

```powershell
$env:OLLAMA_HOST='127.0.0.1:11434'
$env:OLLAMA_NO_CLOUD='1'
$env:OLLAMA_NUM_PARALLEL='1'
ollama serve
```

3. Only after approval for 0.5B, run the following from the repository root in the second shell. The script checks the official manifest digest and an empty resident model list. A tag change requires independent review. It never unloads unrelated models.

```powershell
ollama pull qwen2.5:0.5b
node scripts/local-feasibility.mjs qwen2.5:0.5b --approved-synthetic
ollama ps
ollama stop qwen2.5:0.5b
```

4. Close the dedicated server after the trial. Use an empty resident set to measure initial loading, followed by seven warm requests. The script records local first content latency, reported model load and output rate, sampled aggregate Ollama working set, system CPU, low available memory and reported VRAM. Summed process working sets can double-count shared pages and miss short spikes. An unloaded model can still be in the OS file cache. Record disk paging separately. [Chat API](https://docs.ollama.com/api/chat)
5. Proposed feasibility gate for a synthetic adapter only. Require all eight responses within the 30 second per-request and 180 second total deadlines, both JSON schemas valid, both basic inference cases correct, at least six exact grades and adequate memory without sustained paging. Report both language grades separately. One question per language cannot establish fluency. No production routing follows automatically. The script uses conservative available-memory guards of 3 GiB for 0.5B, 5 GiB for 1.5B and stops below 1.5 GiB during sampling. These are local trial choices, not manufacturer requirements. Consider 1.5B only with sufficient free memory, a reason to compare and download approval.

Keep device inventory private. The initial inspection supports a small CPU-first trial only. Integrated graphics do not establish dedicated VRAM or supported acceleration. No common inference runner was detected in standard locations. Custom installations remain possible.

Repeat before choosing a model. In Task Manager → Performance check available RAM, CPU and GPU dedicated versus shared memory. Check free space on the intended install drive. These PowerShell checks omit account and machine identifiers. CIM was inaccessible during the first inspection.

```powershell
node -e "const o=require('node:os'); console.log(o.platform(),o.release(),o.arch(),o.cpus()[0].model,o.cpus().length,Math.round(o.totalmem()/2**20),Math.round(o.freemem()/2**20))"
Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM
Get-PSDrive -PSProvider FileSystem | Select-Object Name,Free
Get-Command ollama,lms,llama-cli,llama-server -ErrorAction SilentlyContinue | Select-Object Name
```

Use the project's pinned Node 24 toolchain. After approval use [Ollama for Windows](https://docs.ollama.com/windows), set `OLLAMA_NO_CLOUD=1`, restart and verify [local-only operation](https://docs.ollama.com/faq) on `127.0.0.1:11434`. No port forwarding, tunnel or LAN listener. Start with one CPU request at a time, 2,048 context tokens and 128 generated tokens. Consider [Qwen2.5 0.5B](https://ollama.com/library/qwen2.5:0.5b) first. Compare [1.5B](https://ollama.com/library/qwen2.5:1.5b) only after freeing memory. Their published 398 MB and 986 MB model layers exclude runtime and context memory. Measure cold and warm latency, actual memory pressure, accuracy and `ollama ps` processor placement before routing. Stop on paging or poor answers. No performance claim is established.

## V1.1 · one local text request

1. In a separate `companion/` Node process detect installed models via [GET /api/tags](https://docs.ollama.com/api/tags) and [POST /api/show](https://docs.ollama.com/api-reference/show-model-details). Pin an owner-approved local model digest, text capability and bounded context. Use [POST /api/chat](https://docs.ollama.com/api/chat) with streaming and tools disabled. Reject redirects, remote models, unexpected roles, missing digests and oversized input or output. Never accept an endpoint, shell command, file path or model download from a message.
2. Prove the adapter against loopback and synthetic public inputs first. Then add an off-by-default flag to `src/config/env.ts`, a separately authenticated poll/result handler in `src/index.ts` and a proposed `src/providers/local.ts`. Continue using `AIProvider.generateResponse(AIRequest)`, `ProviderError`, `TemporaryModelError`, `validatedText`, usage and incomplete callbacks. Return text, finish status, model digest, elapsed time and optional prompt/output counts. Never trust the companion to authorize tools or alter the delivery ledger.
3. Pair one device only after an allowlisted owner's private confirmation. Store its independent random secret in the Windows credential store and a Worker secret. Use outbound HTTPS POST only. Sign method, path, body digest, device ID, timestamp, sequence and expiry with standard [Web Crypto HMAC](https://developers.cloudflare.com/workers/examples/signing-requests/). Verify before accepting a request. Bind the owner server-side, reject clock skew above 30 seconds and atomically advance a persistent per-device sequence. A reset requires pairing again. Revoke the device on loss. Never log payloads or authentication material.
4. Rehearse a separate additive D1 migration locally. Track device grant, last successful readiness poll, sequence and model capabilities. Keep request ID, owner, original update, step, expiry, claim token, status and short-lived encrypted payload in a separate queue. Use a unique owner/update/step key. Reserve a single job under the delivery lease and acknowledge it through the existing staged reply. The existing synchronous provider interface must never wait for a sleeping laptop. In V1.1 return a queued status and allow explicit owner retrieval through a proposed result command. Reuse the original reservation and never infer again on retrieval.
5. During an owner-started session poll every 10 seconds, with one outstanding request. Stop after 30 idle minutes. Three missed polls mark the device unavailable. Use a 60-second job expiry, shorter bounded inference timeout and single atomic claim. Recheck device, owner and active grant at claim and completion. Accept only the first matching, unexpired result. Clear payloads on consumption, revocation or expiry. A 30-minute idle session costs about 180 polls before result traffic. Measure actual D1 reads, indexed writes and [Worker requests](https://developers.cloudflare.com/workers/platform/limits/) against [free capacity](https://developers.cloudflare.com/d1/platform/pricing/) before production.

## V1.2 · policy and recovery

Extend `src/providers/registry.ts` and `src/intelligence/budget.ts` with device-scoped health, latency and local reservations inside the existing shared caps. Keep calculations, permissions and planning deterministic. Keep Gemini primary for authorized reasoning. Offer local execution only for explicitly eligible, short, standalone public text when the device is fresh and capable. Use the existing public-envelope checks and a separate local grant. Never inherit the Workers AI grant. Keep personal records, history, Calendar, research and job payloads out of the companion. Label the actual provider in diagnostics and usage. A Telegram request still passes through the cloud Worker.

If unavailable before claim, atomically cancel the local offer before choosing an independently authorized cloud route. Keep Gemini first and Workers AI limited to consented public fallback. After claim, an uncertain outcome stays fenced. Report interruption and require explicit retry. Never reroute a local-only request to cloud. The laptop being off must leave the existing cloud commands and schedules available. The companion cannot process new Telegram requests when disconnected.

Test loopback, wrong owner, forged or repeated sequence, stale heartbeat, revoked grants, digest changes, deadline, sleep after claim, late output, duplicate Telegram delivery, private-context denial and quota exhaustion. Verify the full [local suite](TESTING.md), then one approved synthetic trial with the laptop on and another with it off. Roll back by disabling routing, revoking pairing, stopping the companion and reconciling claimed work. Keep D1 data and the last verified cloud Worker. Never restore D1 as a routing rollback.
