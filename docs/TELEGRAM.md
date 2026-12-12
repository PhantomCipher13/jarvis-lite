# Telegram commands in V1 RC1

The same commands apply to RC2. Send `/providers` for configured models, `/usage` for observed usage, and `/plan RESEARCH REQUEST` if you want a public research step to be resumable. Send `/continue` after an incomplete explicit plan. For an ordinary interrupted question, reply to the original message with `/continue` if prompted. [Android acceptance sequence](V1_FINAL.md)

Type commands in the allowlisted owner's private bot chat. Replace ID with the number returned by the bot. Use `/capabilities` and `/status` to inspect the running instance. Feature availability depends on the deployed version, operator configuration and owner permissions. Keep confidential material out of free inference and research services.

| Purpose | Commands and behavior |
| --- | --- |
| Help and usage | `/start`, `/help`, `/memoryhelp`, `/capabilities`, `/status`, `/usage`, `/providers`. Use `/trace QUESTION` for an execution summary. Reservations and provider-reported usage have different meanings. |
| Conversation and decisions | Send an ordinary question, `/decide CHOICE`, `/research PUBLIC QUERY` or `/plan REQUEST`. Use `/continue` for retained unfinished work or reply to your own original message. `/clearcache` clears cached research. |
| History | `/context status`, `/context on`, `/context days 1–7`, `/clear`, `/context off`. Enabling recent turns does not grant access to saved memories. |
| Save and browse | `/remember CATEGORY TEXT`, `/memories [PAGE]`, `/category CATEGORY [PAGE]`, `/projects [PAGE]`, `/find TEXT`, `/view ID`, `/details ID`, `/edit ID TEXT`, `/forget ID`. Editing revokes automatic sharing. |
| Permission and retention | `/ask ID QUESTION` permits a one-off attachment. `/share ID gemini`, `/unshare ID`, `/restrict ID`, `/unrestrict ID`. Restriction also blocks one-off use. `/retain ID DAYS` or `forever`, `/importance ID low\|normal\|high`, `/topic ID KEY`, `/infer CATEGORY TEXT`, `/confirm ID`. |
| Review and organize | `/maintenance [PAGE]`, `/merge KEEP DUPLICATE`, `/done ID`, `/archive ID`, `/archived [PAGE]`, `/restore ID`. For executive task completion use `/task done ID`. |
| Ideas and decisions | `/idea TEXT`, `/ideas [PAGE]`, `/journal OBJECTIVE`, `/journals [PAGE]`, `/journalset ID FIELD TEXT`, `/feedback ID TYPE TEXT`. See `/memoryhelp` for fields and feedback types. |
| Profile and import | `/profile [FIELD]`, `/profile link ID FIELD`, `/import JSON`, `/import confirm TOKEN`, `/import cancel`. Review the preview and explicitly authorize sharing if desired. |
| Tasks and goals | `/task add TITLE \| minutes=30 \| priority=high`, `/task show ID`, `/task edit ID \| project=Portfolio`, `/task done ID`, `/task cancel ID`, `/tasks open` or `all`. `/goal add TITLE`, `/goal link ID`, `/goal date ID \| due=DATE`, `/goal show ID`, `/goals [PAGE]`, `/milestone add GOAL_ID TITLE \| target=NUMBER`, `/milestone progress ID NUMBER`. |
| Planning | `/planning`, `/planning timezone AREA/CITY`, `/planning buffer MINUTES`, `/commitment YYYY-MM-DD HH:MM-HH:MM TITLE`, `/commitment cancel ID`, `/today MINUTES`, `/replan MINUTES`, `/reviewday`. Both plan commands also accept a date and time window for tomorrow. |
| Briefings and focus | `/briefing`, `/evening`, `/weekly`, `/unfinished`, `/obstacle TEXT`, `/focus`, `/focus on`, `/focus off`, `/focus missed ID`. Interactive reviews use recorded commitments, completions and owner-reported obstacles. |
| Jobs | `/job OBJECTIVE`, `/jobs [ID]`, `/run ID`, `/answerjob ID TEXT`, `/approve ID HASH`, `/canceljob ID`. Inspect the payload and use the exact one-use approval returned for that job. |
| Optional notifications | `/reminder TASK_ID ISO_TIME`, `/reminder TASK_ID pause\|cancel`, `/notifications on\|off`, `/notifications quiet HH:MM-HH:MM` or `quiet off`. `/schedule once\|daily\|weekly ISO_TIME WORKFLOW [TEXT]`, `/schedule task ID`, `/schedule status\|pause\|resume\|cancel ID`, `/schedule edit ID ISO_TIME`, `/schedules`, `/proactive stop\|resume\|jobs\|limit N\|retry ID`. Automatic dispatch is operator-paused in RC1. |
| Optional speech, Calendar and fallback | `/voice`, `/voice text\|both\|spoken\|off`, `/calendar`, `/calendar connect`, `/calendar confirm PROOF`, `/calendar disconnect`, `/providers on\|off`. Use the Calendar proof only in your own chat. “Public voice question” explicitly requests an isolated public answer. |

For filters, task dependencies, milestones, recurrence rules and integration permissions see the detailed references. [Executive examples](V030_RC1.md) · [Schedules and focus](PROACTIVE.md) · [Voice and Calendar](VOICE_CALENDAR.md) · [Provider consent](provider.md)
