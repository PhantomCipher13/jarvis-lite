# JARVIS Lite handover for Gemini in Antigravity

Open the directory containing this project's package.json and AGENTS.md as the repository root. The private deployment workspace is separate from this source repository.

| Reference | Meaning |
| --- | --- |
| main at 0fa551ff7c62cfc65d20d6b2466c6e1b36fddd1a | Preserved v0.2.0 release baseline. |
| fix/v0.2.1-intelligence-reliability at 59f4212aca09aa5a8b9b2d008afa42dd40f94826 | Exact application, test and migration snapshot captured on entry to the audit. |
| audit/phase-0-baseline | The candidate above plus Phase 0 documentation. Use git rev-parse HEAD for the checkpoint. A Git-generated ZIP also embeds the commit ID in its archive comment. |

The Phase 1 RC is on fix/phase1-intelligence-rc. Verify the commit using git rev-parse HEAD or the Git archive comment. The 12 synthetic questions and reference checks were frozen at 278b903. See the [implementation and live results](PHASE1_REPORT.md) and [module interfaces](ARCHITECTURE.md). The original paid-to-free, decimal and compound-list defects now have regressions. The remaining priority is the unanswered numeric D1 lookup and overconfident commercial advice. The next implementation or rollout requires a separate owner decision.

## Recovery and operator handoff

This checkpoint requires no production rollback. To reproduce the deployed-era release locally, use a separate checkout of main at the v0.2.0 hash above. Keep uncommitted operator settings and the existing instance separate.

Before any future deployment, confirm the Cloudflare account, current active Worker version, existing D1 binding and migration ledger. Record the active version and D1 recovery bookmark privately. Drain pending deliveries before switching versions. Apply 0005 only to the existing database when authorized. Verify the version, authenticated delivery, owner isolation, context retention and a research answer afterward.

If a future rollout fails, pause traffic and inspect pending delivery formats before rolling the Worker back to the privately recorded prior version. v0.2.0 does not interpret new plan rows, shorter retention or numbered-reply cursors. Handle these states before reopening traffic. Retain additive schema when safe. D1 Time Travel can replace later writes, so data restoration requires a matching recovery point and explicit operator authorization. Never overwrite history or release tags to roll back.
