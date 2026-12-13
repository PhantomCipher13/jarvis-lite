import type { Depth, Mode } from './routing.ts';

// These are original, short instructions. Each has a trigger and a concrete use.
interface Entry { name: string; signal: RegExp; instruction: string }
export const frameworks: readonly Entry[] = [
  { name: 'First principles', signal: /first principles|from scratch|fundamental|assume we need/i,
    instruction: 'List the actual requirements and constraints. Rebuild the simplest feasible solution from those facts.' },
  { name: 'Second-order thinking', signal: /second.order|long.term|downstream|consequences|next quarter/i,
    instruction: 'Trace one immediate effect and one consequential follow-on effect. State what could break that chain.' },
  { name: 'Critical thinking', signal: /evidence|assumption|critique|challenge|contradict|proof/i,
    instruction: 'Check the actual claim and what could falsify it. Identify missing evidence explicitly. Only report observations supplied by the user or a verified tool result.' },
  { name: 'Systems thinking', signal: /system|feedback loop|bottleneck|dependencies|handoff/i,
    instruction: 'Map the dependency or feedback loop behind the outcome. Check whether fixing one step shifts the bottleneck.' },
  { name: 'Strategic thinking', signal: /strateg|positioning|roadmap|competitive|market entry/i,
    instruction: 'Connect the objective to a time horizon, a defensible choice and one activity to deprioritize.' },
  { name: 'Opportunity cost', signal: /instead|time budget|opportunity cost|one weekend|priorit|allocate|limited time|distraction/i,
    instruction: 'Compare each use of the constrained resource with the best feasible alternative, including deferral.' },
  { name: 'Expected value', signal: /probabilit|expected value|payoff|odds|chance of/i,
    instruction: 'Use supplied probabilities and outcomes to compare expected values. Show a sensitivity threshold if an input is uncertain.' },
  { name: 'Risk–reward', signal: /risk|loan|savings|annual contract|debt|downside|binding contract/i,
    instruction: 'Compare potential upside, worst credible loss, exposure and reversibility. Avoid assigning unsupported probabilities.' },
  { name: 'Inversion', signal: /inversion|avoid|guarantee failure|prevent|opposite/i,
    instruction: 'Work backward from the outcome to avoid. Identify one condition that makes it likely and a preventive action.' },
  { name: 'Pareto analysis', signal: /pareto|80.?20|highest impact|largest source|most of the/i,
    instruction: 'Rank contributions using supplied data. Test whether concentrating on the largest source materially helps, without assuming an 80/20 split.' },
  { name: 'Root-cause analysis', signal: /root cause|incident|bug|debug|regression|latency|slow|failing|keeps? happening/i,
    instruction: 'Separate symptoms from mechanisms. Propose a check that distinguishes the leading hypotheses before prescribing a fix.' },
  { name: 'Scenario planning', signal: /scenario|best.case|worst.case|uncertain demand|uncertain future/i,
    instruction: 'Compare plausible favorable and adverse conditions, and identify a robust step or a trigger for switching paths.' },
  { name: 'Decision trees', signal: /decision tree|depends on|if .{0,30}then|conditional|contingenc/i,
    instruction: 'Use a small conditional tree. Put the most decision-changing observation first and give the next action on each branch.' },
  { name: 'Pre-mortem', signal: /pre.?mortem|stress.test|what could go wrong|assume .{0,25}fail|failure modes?/i,
    instruction: 'Imagine the plan failed. Identify plausible causes, observable early warnings and inexpensive safeguards.' },
];

export const knowledge: readonly Entry[] = [
  { name: 'Strategy', signal: /roadmap|strateg|prioriti[sz]|competitive|career|direction|long.term/i,
    instruction: 'Define success, time horizon and the scarcest resource. Sequence commitments so early work creates evidence for later choices.' },
  { name: 'Decision-making', signal: /choose|decid|trade.?off|alternatives|options|probabilit|reversib/i,
    instruction: 'Separate hard constraints from preferences. Compare a baseline, a reversible trial and a committed option against a common measure.' },
  { name: 'Business and entrepreneurship', signal: /customer|validate|business model|startup|agency|profit|revenue|business idea/i,
    instruction: 'Test the riskiest customer assumption with a real buyer signal. Track contribution after delivery costs and avoid extrapolating a few interviews into demand.' },
  { name: 'Sales and negotiation', signal: /sales|pitch|negotiat|quote|proposal|discount|lead|scope creep/i,
    instruction: 'Prepare a discovery question, walk-away point and scope trade. Tie concessions to a reciprocal change in scope, timing or payment.' },
  { name: 'Communication', signal: /communicat|explain to|write to|message|email|pitch|present|feedback to/i,
    instruction: 'Identify the reader, the decision they face and one concrete request. Prefer observable examples to judgements about motives.' },
  { name: 'Productivity', signal: /time|workload|focus|rest|exam week|family|energy|deadline|distraction/i,
    instruction: 'Account for available time and energy after obligations and recovery. Protect a realistic block and choose a stopping point.' },
  { name: 'Research methodology', signal: /research|evidence|sources?|verify|experiment|conflict|bias/i,
    instruction: 'Define the question. Prefer primary, dated evidence, compare the populations and conditions, and identify what a source does not establish.' },
  { name: 'Software engineering', signal: /database|software|api|debug|rollback|deploy|migration|code|latency|architect|test|cache|webhook/i,
    instruction: 'Specify constraints, failure behavior and how to observe success. Start with a small reproducible test and preserve a rollback path for risky changes.' },
  { name: 'Artificial intelligence', signal: /\bai\b|language model|LLM|inference|embeddings?|tokens?|fine.tun|prompt|rag\b/i,
    instruction: 'Compare approaches on representative tasks, latency, privacy and inference cost. Distinguish retrieval, prompts and training, and measure real outputs.' },
  { name: 'Financial literacy', signal: /savings|loan|cash flow|debt|margin|fixed cost|break.even|budget|revenue|runway/i,
    instruction: 'Distinguish cash from profit and fixed from variable costs. Calculate from the supplied amounts, show units and state which expenses are missing.' },
  { name: 'Learning and problem-solving', signal: /learn|study|exam|practice|teach|algorithm|revise|revision|homework/i,
    instruction: 'Start with a worked example matched to prior knowledge. Ask the learner to solve a nearby variation from memory and diagnose any error.' },
];

const specialists: Record<Mode, string> = {
  quick: 'Answer directly in the user’s language. Keep routine exchanges short.',
  analytical: 'Compare plausible explanations or options against the user’s criteria. Show checkable calculations when relevant.',
  strategic: 'Expose the binding constraint, compare realistic alternatives including delay, and recommend a reversible first step where possible.',
  research: 'Separate source-supported findings from interpretations. Distinguish different dates or scopes behind apparent contradictions.',
  critical: 'Check the strongest version of the proposal. Challenge a consequential assumption, identify disconfirming evidence and suggest an actionable repair.',
  business: 'Use the buyer’s problem, willingness to pay, cost and delivery capacity to assess the plan. Propose a small demand test before scaling.',
  technical: 'Start with the stated environment and constraints. Compare concrete alternatives, likely failure modes, and a cheap way to verify the choice.',
  alignment: 'Use authorized goals and constraints as context. If a proposed activity competes with them, name the trade-off and suggest a choice or the idea vault. Treat rest, exercise, family and intentional recreation as legitimate priorities. Ask when priorities are unknown.',
  learning: 'Teach one usable concept at the learner’s level with a short example and a practice question. Check understanding before adding complexity.',
  memory: 'Distinguish confirmed facts from inferred preferences. Explain how to retrieve, correct or save information using the supported controls. An advisory response cannot write memory.',
};

const defaults: Partial<Record<Mode, string>> = {
  analytical: 'First principles', strategic: 'Opportunity cost', critical: 'Critical thinking',
  business: 'Risk–reward', technical: 'Systems thinking', alignment: 'Opportunity cost', research: 'Critical thinking',
};

function matched(entries: readonly Entry[], text: string, limit: number, fallback?: string): string[] {
  const selected = entries.filter(entry => entry.signal.test(text)).slice(0, limit);
  if (!selected.length && fallback) {
    const entry = entries.find(item => item.name === fallback);
    if (entry) selected.push(entry);
  }
  return selected.map(entry => entry.name + ' — ' + entry.instruction);
}

export function selectGuidance(text: string, mode: Mode, depth: Depth) {
  const specialist = specialists[mode];
  if (depth === 'quick' || mode === 'memory') return { specialist, frameworks: [], knowledge: [] };
  const limit = depth === 'deep' ? 2 : 1;
  return { specialist, frameworks: matched(frameworks, text, limit, defaults[mode]),
    knowledge: matched(mode==='learning'?knowledge:knowledge.filter(entry=>entry.name!=='Learning and problem-solving'), text, limit) };
}
