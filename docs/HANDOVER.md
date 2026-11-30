# Phase 0 handover for Gemini in Antigravity

Open the directory containing this project's package.json and AGENTS.md as the repository root. The private deployment workspace is separate from this source repository.

| Reference | Meaning |
| --- | --- |
| main at 0fa551ff7c62cfc65d20d6b2466c6e1b36fddd1a | Preserved v0.2.0 release baseline. |
| fix/v0.2.1-intelligence-reliability at 59f4212aca09aa5a8b9b2d008afa42dd40f94826 | Exact application, test and migration snapshot captured on entry to the audit. |
| audit/phase-0-baseline | The candidate above plus Phase 0 documentation. Use git rev-parse HEAD for the checkpoint. A Git-generated ZIP also embeds the commit ID in its archive comment. |

Start with the [audit findings](AUDIT_REPORT.md) and [module interfaces](ARCHITECTURE.md). The next highest-value change is a failing regression that pairs paid-only evidence with a free-tier claim and requires the application to reject the claim. Compare the grounded answer and fallback through the normal Telegram handler. Preserve quotas and verify the trace when synthesis fails.

For a separately accepted Phase 1, branch from the audit checkpoint or bring its documentation forward onto the existing fix branch with a normal fast-forward or merge. Freeze independent evaluation cases before tuning. Keep private reports on the operator's machine. No GitHub remote or CI workflow was configured at audit time.

## Recovery and operator handoff

This checkpoint requires no production rollback. To reproduce the deployed-era release locally, use a separate checkout of main at the v0.2.0 hash above. Keep uncommitted operator settings and the existing instance separate.

Before any future deployment, confirm the Cloudflare account, current active Worker version, existing D1 binding and migration ledger. Record the active version and D1 recovery bookmark privately. Drain pending deliveries before switching versions. Apply 0005 only to the existing database when authorized. Verify the version, authenticated delivery, owner isolation, context retention and a research answer afterward.

If a future rollout fails, pause traffic and inspect pending delivery formats before rolling the Worker back to the privately recorded prior version. v0.2.0 does not interpret new plan rows, shorter retention or numbered-reply cursors. Handle these states before reopening traffic. Retain additive schema when safe. D1 Time Travel can replace later writes, so data restoration requires a matching recovery point and explicit operator authorization. Never overwrite history or release tags to roll back.
