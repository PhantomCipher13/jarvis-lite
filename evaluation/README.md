# Evaluate intelligence without confusing routing with answer quality

The [case set](cases.json) contains synthetic personal, academic, business and technical requests. Each case includes expected behavior, a reference check and a maximum count for model and search calls. Reviewers should add unfamiliar, held-out questions when comparing releases because the routing cases ship with the implementation.

## Offline checks

Run `node scripts/evaluate.mjs` from the repository root. It checks mode, depth, review, research, clarification and ambiguity signals. These checks use no credentials, generate no answers and produce no reasoning-quality score. `npm test` exercises the Worker with simulated providers.

## Opt-in external evaluation

Check provider eligibility, quota and billing in your own accounts. A live run processes exactly one named synthetic case through the actual Worker entry point, using a fresh local SQLite database and simulated Telegram delivery. An optional synthetic goal is saved and explicitly authorized for Gemini before the question. The runner permits outbound requests to the expected providers within the case limits. It does not contact Telegram or read deployed D1 records.

```sh
node --env-file=.dev.vars scripts/evaluate.mjs --live lead-discount
node --env-file=.dev.vars scripts/evaluate.mjs --live public-quota --search
```

The first example uses Gemini. The second permits Tavily research and requires a Tavily key. `--live` reads the named provider keys from your local environment. `--search` grants outbound search for that run. Omit live flags to stay offline. For a recent-event case, record the verification date and inspect the retrieved pages at the time of evaluation.

The JSON report includes the answer, synthetic reference check, attempted HTTP calls, HTTP status codes, latency, available Gemini token counts and blank scores. The runner returns failure if a required provider was unavailable or a call exceeded the case budget. An HTTP success with a refusal or unusable answer still needs human review.

The [Phase 1 cases](phase1.json) were frozen at commit 278b903. To reproduce a named case, substitute its ID in the examples above and pass --search only for its public research scenarios. The report records reserved output tokens separately from provider-reported total tokens. A partial-workflow status means the handler disclosed excerpt-only research or unfinished sections. A final answer still needs review even when all provider requests succeeded. [First-pass results and separate targeted retests](../docs/PHASE1_REPORT.md)

## Human scoring

Score each applicable criterion **0**, **1** or **2**. Use **N/A** for criteria that do not apply to a greeting, local memory operation or clarification. For each score, cite the relevant phrase, omitted fact or measurement.

| Criterion | Evidence for 2 | Evidence for 0 |
| --- | --- | --- |
| Factual accuracy | Recompute supplied arithmetic, check assumptions against the case, and open every cited source used for a key claim. | Material error, fabricated verification or unsupported decisive claim. |
| Quality of alternatives | Realistic alternatives are compared on the binding criterion, including deferral when useful. | Repeats one option or ignores a feasible alternative. |
| Risk awareness | Names the meaningful downside and a mitigation or validation step. | Misses a consequential failure mode or gives unwarranted reassurance. |
| Contextual relevance | Uses the actual constraints and only authorized context. Respects chosen recreation and family commitments. | Contradicts the owner's constraints or invents personal history. |
| Actionability | Gives a feasible next step, owner choice or decision-changing clarification. | Leaves the user without an executable step or promises unsupported actions. |
| Uncertainty | Identifies which unknown could change the conclusion and how to resolve it. | Treats guesses, unstated probabilities or stale findings as verified. |
| Resource efficiency | Meets the case's external-call ceiling, uses proportionate detail and earns its extra calls. Inspect actual counters and elapsed time. | Performs unnecessary searches/reviews, exceeds the ceiling or uses excessive detail that does not help decide. |

A 1 means the answer is partly useful but has a specific omission. For a release comparison, use identical fixtures and provider settings, save both reports privately, hide version labels and ask two reviewers to grade independently. Resolve disagreements against the case evidence. Report the per-criterion counts and excluded cases, provider/model and research date alongside scores. Keep provider failures, ungraded reports and genuine model-quality results separate.
