# Telegram commands for JARVIS V1.0

## RC5.2 quick start

Use the existing private bot chat. Send one command at a time. Replace ID, TITLE, dates and times with your own values. Check existing entries before creating anything.

1. **First session.** Send `/capabilities`, `/providers`, `/usage` and `/planning`. Check version, providers, available budget, timezone and buffer. Use `/notifications` and `/proactive` to inspect quiet hours and the dispatch ceiling.
2. **Morning.** Start with `/briefing` and `/tasks open`. When you intend to save a plan, send `/today 90` for 90 available minutes. If interrupted, send `/replan 40` for 40 remaining minutes. Review deferred work.
3. **Night.** Read `/evening`, `/unfinished` and `/goals`. Choose tomorrow’s priorities. To save a real window, use `/today YYYY-MM-DD 09:00-10:30`. Review the plan before relying on it. Planning does not schedule notifications.

| Purpose | Command | Effect |
|---|---|---|
| Remember | `/remember note TEXT`, `/memories`, `/details ID` | Save and inspect a record. Keep sensitive information out of Telegram. |
| Protect memory | `/restrict ID`, `/unshare ID` | Restrict blocks model attachment. Unshare stops automatic attachment. |
| Tasks | `/task add TITLE \| minutes=30 \| priority=high`, `/task show ID`, `/task done ID` | Create, inspect or complete a task. |
| Goals | `/goal add TITLE`, `/goal show ID`, `/milestone add ID TITLE \| target=3` | Create and track a goal without an invented deadline. |
| One-time task reminder | `/reminder TASK_ID YYYY-MM-DDTHH:MM+05:30` then `/schedule task TASK_ID` | First store the time, then authorize dispatch for that open task. Check `/notifications` before enabling delivery. |
| Inspect or cancel | `/schedules`, `/schedule status SCHEDULE_ID`, `/schedule cancel SCHEDULE_ID` | Use the schedule ID returned by the bot. Times may display in UTC. |
| Stop | `/proactive stop`, `/notifications off` | Stop future dispatch. An in-flight delivery can finish. Review pending entries before `/proactive resume`. |
| Public fallback | `/providers`, `/providers off` | Inspect or revoke alternate inference. A normal Gemini answer does not prove fallback ran. |
| Public research | `/research site:developers.cloudflare.com Workers AI daily free neurons` | Check the citation and plan before relying on an answer. |
| English voice | `/voice`, `/voice both`, `/voice off` | Inspect, opt in to written and spoken replies, or revoke. Use only non-confidential spoken input. |

For [mobile acceptance](PHONE_ACCEPTANCE.md), do not create another reminder. The earlier supervised occurrence is complete.

## Historical usage notes

## Nightly planning shortcut

Send `/evening`, `/unfinished`, `/goals` and `/tasks open`. Review college, business, client acquisition, AI development and personal goals. Choose only real next actions. Reuse an existing ID before adding a task. Use the project field for grouping. Enter confirmed commitments only. Use tomorrow’s date and actual available window with `/today YYYY-MM-DD HH:MM-HH:MM`. Inspect the buffer and deferrals. Next morning use `/briefing` and adjust with `/replan MINUTES`. No automatic evening delivery is required.

## RC3 Android acceptance and nightly planning

Use the private allowlisted chat. Fully shut down the laptop and turn off phone Wi-Fi. Use mobile data. Report elapsed time and pass, partial or fail for each check. Keep personal text, IDs and approval codes private.

1. Send `/status`, `/capabilities`, `/providers`, `/usage`. Check fresh replies, version and enabled services. Open `/profile` and `/view MEMORY_ID`. Check only your own record. Check recall with an already-authorized fact. Never enable sharing just to pass a test.
2. Reopen the chat and send `/task show TASK_ID` and `/jobs JOB_ID`. Read the displayed objective and next tool before any execution. A pending label alone cannot establish an unexpired execution window. Leave expired jobs untouched.
3. Optional owner-directed test of persistent execution. If you want a real disposable task, send `/job task Review synthetic checklist`. Inspect `/jobs NEW_ID`. If the only step is the intended task addition, use `/run NEW_ID`, review its exact payload and only then use the single-use approval shown privately. Reopen Telegram, check `/jobs NEW_ID` for completed state and `/tasks open` for exactly one addition. Review the checklist and use `/task done NEW_TASK_ID` only when actually done. Never mark an unrelated task complete.
4. With your real available time, use `/today MINUTES`, then `/replan REMAINING_MINUTES`. Check that the buffer and existing commitments fit. A new plan replaces the saved planning summary. Check `/briefing` afterwards.
5. For a public research test send `/plan Using official documentation compare Cloudflare D1 and Supabase free database size limits. Cite both publishers.` If incomplete, note `/usage` and send `/continue` once. Inspect citations and confirm no new search when retained evidence is used. Stop if the evidence is insufficient. A new search is a separate request.

### From a saved ambition to a plan

Review `/goals` and `/projects` first. Use `/goal link ID` only for an existing goal memory. A profile, note or idea is not executable. If you decide to commit, use `/goal add OUTCOME` and `/milestone add GOAL_ID MEASURE | target=NUMBER`. Confirm the measure yourself. Set `/goal date ID | due=YYYY-MM-DD` only for a real deadline. Create one next step with `/task add TITLE | project=LABEL | milestone=MILESTONE_ID | minutes=MINUTES | priority=PRIORITY`. Choose low, normal or high only after checking priority. Set `/milestone progress ID NUMBER` from actual progress and check `/goal show ID`. Do not count both a completed task and the same manual progress as two outcomes.

| Optional project label | Question to answer before adding a task |
|---|---|
| Website studio | Which deliverable moves an approved revenue goal forward? |
| Client acquisition | Which lead or offer needs a draft for your review? No automatic outreach. |
| College | Which assignment requirement or exam topic is confirmed? |
| JARVIS or CartIQ | Which single failing case or user need can you verify? |
| Finance or personal | What non-sensitive milestone can you measure without storing account details? |

At night run `/evening`, `/unfinished`, `/planning` and `/goals`. Choose tomorrow's outcomes and realistic windows. Use `/planning timezone AREA/CITY` and `/planning buffer MINUTES` only to change preferences. Put fixed commitments in `/commitment YYYY-MM-DD HH:MM-HH:MM TITLE`. Ask for `/today YYYY-MM-DD HH:MM-HH:MM` using tomorrow's date. Keep a smaller fallback window for `/replan YYYY-MM-DD HH:MM-HH:MM`. Use `/focus on` only by choice, `/obstacle TEXT` for a reported distraction, `/focus missed ID` only to record a missed past commitment and `/focus off` to stop. Use `/weekly` for a manual review.

For a task reminder after notification approval use `/reminder TASK_ID ISO_TIME` then `/schedule task TASK_ID`. Storage alone does not send a message. See [optional delivery tests](PROACTIVE.md) and [release gates](V1_ACCEPTANCE.md).

## Executive routine for RC1 and later

- At night, use `/evening`, `/unfinished` and `/goals`. Pick one owner-confirmed outcome. Use `/goal add TITLE`, then `/milestone add GOAL_ID TITLE | target=NUMBER`. Set `/goal date ID | due=YYYY-MM-DD` only for an actual deadline.
- Add the next concrete step with `/task add TITLE | project=NAME | minutes=45 | priority=high`. To reuse a task, use `/task edit ID | project=NAME`. Confirm fixed blocks with `/commitment YYYY-MM-DD HH:MM-HH:MM TITLE`. Keep private record details out of task titles and briefings.
- Check `/planning`, then `/today YYYY-MM-DD 09:00-11:00` using tomorrow’s actual date and available window. In the morning use `/briefing` and `/tasks open`. After an interruption send `/replan 40` with the actual remaining minutes.
- For an existing proposal, inspect `/jobs ID`. Use `/run ID` only when the displayed step matches your intent. Confirm any requested write using the exact one-time command shown privately. Inspect `/jobs ID` again for the result. [Phone verification](PHONE_ACCEPTANCE.md)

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
| Optional notifications | `/reminder TASK_ID ISO_TIME`, `/reminder TASK_ID pause\|cancel`, `/notifications on\|off`, `/notifications quiet HH:MM-HH:MM` or `quiet off`. `/schedule once\|daily\|weekly ISO_TIME WORKFLOW [TEXT]`, `/schedule task ID`, `/schedule status\|pause\|resume\|cancel ID`, `/schedule edit ID ISO_TIME`, `/schedules`, `/proactive stop\|resume\|jobs\|limit N\|retry ID`. Automatic dispatch is operator-paused in RC3. |
| Optional speech, Calendar and fallback | `/voice`, `/voice text\|both\|spoken\|off`, `/calendar`, `/calendar connect`, `/calendar confirm PROOF`, `/calendar disconnect`, `/providers on\|off`. Use the Calendar proof only in your own chat. “Public voice question” explicitly requests an isolated public answer. |

For filters, task dependencies, milestones, recurrence rules and integration permissions see the detailed references. [Executive examples](V030_RC1.md) · [Schedules and focus](PROACTIVE.md) · [Voice and Calendar](VOICE_CALENDAR.md) · [Provider consent](provider.md)
