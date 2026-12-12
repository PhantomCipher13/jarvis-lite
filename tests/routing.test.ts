import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frameworks, knowledge, selectGuidance } from '../src/intelligence/library.ts';
import { route } from '../src/intelligence/routing.ts';

test('personal recall and reasoning take precedence over incidental teaching vocabulary',()=>{
  const recall='Explain what I am studying and what my business does.';
  assert.equal(route(recall).mode,'quick');
  assert.equal(route(recall).needsClassification,false);
  assert.equal(route('All blue tiles are square. No square tile is heavy. Can a blue tile be heavy?').mode,'analytical');
  assert.equal(route('Recommend a feasible plan and explain the opportunity cost.').mode,'strategic');
  assert.equal(route('Teach me how database indexes work').mode,'learning');
  assert.equal(route('Explain database indexes').mode,'learning');
  assert.doesNotMatch(selectGuidance('Compare algorithms for my exam','technical','standard').knowledge.join(),/practice|nearby variation/);
});

test('offline dataset covers all ten modes and matches primary routing and escalation', () => {
  const fixtures = JSON.parse(readFileSync(new URL('../evaluation/cases.json', import.meta.url), 'utf8'));
  assert.equal(new Set(fixtures.map((row: {mode:string})=>row.mode)).size, 10);
  for (const item of fixtures) {
    const plan = route(item.prompt);
    assert.deepEqual([plan.mode, plan.depth, plan.needsReview, plan.needsClassification, plan.needsResearch, !!plan.clarification],
      [item.mode, item.depth, !!item.review, !!item.classify, item.mode === 'research' && !item.clarify, !!item.clarify], item.id);
  }
});

test('simple /decide is single-pass; consequential commitments earn a bounded review', () => {
  assert.equal(route('Portfolio or CRM with one free weekend?', true).needsReview, false);
  assert.equal(route('Should we sign a binding contract before validating demand?', true).needsReview, true);
  assert.equal(route('Quick thoughts on a monthly budget?', true).needsReview, false);
});

test('archives, private deadlines, negative search instructions and restorative choices stay local to routing', () => {
  for (const question of ['What is my current application status?', 'Find my recent notes about current API prices.',
    'Show my latest archived decisions.']) {
    const plan = route(question);
    assert.equal(plan.mode, 'memory', question);
    assert.equal(plan.needsResearch, false);
  }
  assert.equal(route("Don't search online. What are the latest API changes?").needsResearch, false);
  assert.equal(route('I want to start another project even though I have exams and client deliveries due.').mode, 'alignment');
  for (const question of ['Should I take a break to recover today?', 'Is time with my family a distraction?']) {
    const plan = route(question);
    assert.equal(plan.mode, 'alignment');
    assert.match(selectGuidance(question, plan.mode, plan.depth).specialist, /legitimate priorities/);
  }
});

test('dated real-world events trigger lookup, while unnamed events prompt one clarification', () => {
  assert.equal(route('Who won the Australian Open final yesterday?').needsResearch, true);
  assert.equal(route("What happened in today's election in France?").needsResearch, true);
  for (const text of ['Who won yesterday’s final?', "What happened in today's election?"]) {
    assert.ok(route(text).clarification);
    assert.equal(route(text).needsResearch, false);
  }
});

test('framework and knowledge selection remains bounded and distinguishes different advice domains', () => {
  assert.equal(frameworks.length, 14);
  assert.equal(knowledge.length, 11);
  const quick = selectGuidance('hello', 'quick', 'quick');
  assert.deepEqual([quick.frameworks, quick.knowledge], [[], []]);
  const technical = selectGuidance('Investigate latency and a regression', 'technical', 'standard');
  assert.match(technical.frameworks.join(), /Root-cause/);
  assert.match(technical.knowledge.join(), /Software engineering/);
  const decision = selectGuidance('Compare options by expected value and risk under uncertain demand', 'analytical', 'deep');
  assert.equal(decision.frameworks.length, 2);
  assert.match(decision.frameworks.join(), /Expected value/);
  assert.ok(decision.knowledge.length <= 2);
});
