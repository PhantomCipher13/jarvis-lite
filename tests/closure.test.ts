import test from 'node:test';
import assert from 'node:assert/strict';
import { checkedAdvice, exclusionProof } from '../src/intelligence/evidence.ts';
import { orchestrate } from '../src/intelligence/orchestrator.ts';

test('a two-premise exclusion requires both matching predicates and no additional assertions',async()=>{
  const request='All copper badges open the north gate. No badge that opens the north gate opens the vault. Can a copper badge open the vault? Give the inference.';
  const result=await orchestrate(request,{history:async()=>[],relevant:async()=>[]});
  assert.equal(result.text,'No. All copper badges open the north gate, and no badge that opens the north gate opens the vault.');
  assert.equal(result.answered,true);
  for(const changed of [request.replace('opens the north','opens the west'), request.replace('a copper','a red'),
    request.replace('No badge','No pass'),request.replace('open the vault?','open the lab?'),request+' Calculate 5 + 7.',
    request.replace('All copper','All fake copper')])assert.equal(exclusionProof(changed),undefined);
  assert.match(exclusionProof('All steel keys unlock doors. No key that unlocks doors starts engines. Can a steel key start engines?')!,/^No\./);
});

test('booking does not establish receivable status, cash timing or a collection guarantee',()=>{
  const q='A booked edit takes four hours. A sample takes three. Plan five hours.';
  const reply=checkedAdvice(q,'Finish the edit (receivable upon completion). You get paid on delivery. Defer the sample.');
  assert.doesNotMatch(reply,/receivable|paid on delivery/);
  assert.match(reply,/Finish the edit\./);assert.match(reply,/Defer the sample/);
  assert.match(checkedAdvice('A scheduled project requires two hours.','Reserve two hours because payment is due upon completion.'),/Reserve two hours\. Payment timing is unspecified/);
  const terms='Payment is due upon completion.';
  assert.equal(checkedAdvice(q+' '+terms,terms),terms);
  assert.equal(checkedAdvice(q,'Plan\n\nUse four hours. Keep one hour.'),'Plan\n\nUse four hours. Keep one hour.');
});
