# Security and privacy in v0.2

The Worker verifies the Telegram webhook secret and checks the numeric sender against the allowlist in a private chat before accessing D1 or calling a provider. Each deployer controls the bot, database and keys. Keep secrets in Wrangler secrets or the ignored local configuration. The project includes no production credentials.

| Information | Access and lifetime |
| --- | --- |
| Saved record | New and migrated records start with automatic sharing off. `/ask ID` grants one use. `/share ID gemini` grants relevant automatic use of that confirmed record. `/restrict ID` blocks both. Editing the record or journal contents clears the grant. Archived and expired records are ineligible. |
| Inferred preference | `/infer` records a tentative interpretation locally. Confirmation and automatic sharing are separate owner actions. |
| Journal and feedback | A journal grant covers its structured fields. Later edits require a new grant. Feedback is a separate record and needs its own grant. Neither changes application instructions, permissions or provider selection. |
| Recent chat | Disabled by default. When enabled, D1 keeps at most six pairs from the last seven days. Turns that used authorized memory do not enter generic history. `/clear` erases turns and `/context off` also disables retention. |
| Research | Only the prepared query goes to Tavily. Journal entries, saved memory and prior conversation stay in D1 during search. The application validates returned URLs and ties displayed passages to retrieved records. Source text is untrusted, cannot invoke tools and stays outside Gemini prompts. Optional cached reports can be cleared with `/clearcache`. |
| Maintenance | Duplicate, potential conflict, age and relevance flags are suggestions. `/done`, `/merge` and date-based retention archive records. `/forget` is the owner's explicit deletion operation. D1 recovery copies, Telegram and inference providers have their own retention. |
| Operational data | Pending replies support delivery retries. Delivered text is cleared after acknowledgement. Request metadata and provider reservations have bounded retention with scheduled cleanup. The Worker does not log prompts or upstream error bodies. |

Prompt text can influence the quality of an answer. Capability limits are enforced in code. Model answers and classification strings are never dispatched as commands. Only the owner can grant memory access or modify the journal. Credential and sensitivity checks catch known patterns; arbitrary private prose still requires owner judgment when deciding what to type or authorize. Google's free inference data-use terms are particularly relevant to confidential work. [Provider notes](provider.md)

If a key is exposed, revoke it at the provider and replace its Wrangler secret. Re-register the webhook when rotating the Telegram webhook secret. To verify isolation after an upgrade, test an unauthorized sender, grant and revoke a synthetic record, and check `/usage` after a duplicate delivery. [Deployment and verification](deployment.md)
