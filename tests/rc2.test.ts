import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkedAdvice, evidenceDiscipline } from '../src/intelligence/evidence.ts';
import { tablePassage, matchesQuantity } from '../src/research/quantity.ts';
import { TavilyResearchProvider } from '../src/research/provider.ts';
import { postJson } from '../src/providers/http.ts';
import { openTestDb } from './support/sqlite.ts';

test('monthly requests keep the named tier and period in a Markdown table from another publisher',async()=>{
  const raw='| [Starter](/plans/starter) | Pro |\n| --- | --- |\n| Storage | 12 GB (total) | 800 GB |\n| Requests | 30,000 / month | 6 million / day |';
  const query='FictionalHost Starter monthly requests quota';
  assert.equal(tablePassage(raw,query),'Starter — Requests: 30,000 / month.');
  assert.equal(tablePassage(raw,query.replace('monthly','daily')),undefined);
  assert.equal(tablePassage(raw.replace('30,000 / month',''),query),undefined);
  let calls=0;
  const adapter=new TavilyResearchProvider('fixture',async(_url,init)=>{
    calls++; assert.equal(JSON.parse(String(init?.body)).include_raw_content,'markdown');
    return Response.json({results:[...Array.from({length:3},(_,i)=>({url:'https://docs.example.org/debug/'+i,title:'Monthly requests Starter alert',content:'The account logs an error when monthly requests reach the limit.'})),
      {url:'https://docs.example.org/plans',title:'Plans',content:'Requests count against your allocation.',raw_content:raw}]});
  });
  assert.match(await adapter.research(query),/\[1\] Plans\n“Starter — Requests: 30,000 \/ month\.”/);
  assert.equal(calls,1);
});

test('only a complete scoped numerical row can answer a hosted elapsed-time question',()=>{
  const table='| Environment | Metric | Maximum | Condition |\n| --- | --- | --- | --- |\n| Self-hosted | Job duration | 7 days | Scheduled jobs. |\n| Vendor-hosted | Job duration | 9 hours | Applies to each job. |';
  const query='maximum Vendor-hosted job duration in hours';
  assert.match(tablePassage(table,query) ?? '',/Vendor-hosted.*9 hours.*Applies to each job/);
  assert.equal(tablePassage(table.replace('9 hours','Varies'),query),undefined);
  assert.equal(matchesQuantity('total storage limit','Monthly storage is 1 GB.'),false);
  assert.equal(matchesQuantity('daily row-read allowance','In 2026 an alert was added for daily row reads.'),false);
});

test('oversize evidence stops within the response byte budget',async()=>{
  await assert.rejects(postJson(async()=>new Response('x'.repeat(101)),{service:'Tavily',endpoint:'https://example.org',body:{},headers:{},timeoutMs:1000,maxResponseBytes:100}),/size budget/);
});

test('financial guidance withholds affirmative stage reversals and invented conversion rates',()=>{
  const q='An unsigned proposal is outstanding.';
  assert.match(checkedAdvice(q,'This proposal is guaranteed income.'),/still an opportunity/);
  assert.match(checkedAdvice(q,'There is a 90% chance of closing.'),/still an opportunity/);
  assert.equal(checkedAdvice(q,'If it closes, invoice under its terms.'),'If it closes, invoice under its terms.');
  assert.match(checkedAdvice('I invoiced and collected some cash','You have earned revenue of £30 (cash collected).'),/which work has been delivered/);
  assert.match(checkedAdvice('I invoiced £600 and collected £95. What is my available cash?', 'Your available cash is £95.'),/change in cash from those two movements alone/);
  assert.equal(checkedAdvice('My opening balance was £20. I invoiced £70 and collected £10. What is my available cash?', 'Check all movements.'),'Check all movements.');
  assert.match(evidenceDiscipline(q),/invoice is a receivable/);
  assert.equal(evidenceDiscipline('Set a kitchen timer'),'');
});

test('release migration upgrades a populated 0004 ledger without changing a staged reply',t=>{
  const store=openTestDb(':memory:','0004_research_cache.sql');t.after(store.close);
  store.raw.exec("INSERT INTO owner_settings(owner, history_enabled) VALUES ('synthetic',1)");
  store.raw.exec("INSERT INTO deliveries(owner,update_id,state,token,lease_until,created_at,admitted,reply,cursor) VALUES ('synthetic',99,'send','fixture',0,1,1,'old response',1)");
  store.raw.exec(readFileSync(new URL('../migrations/0005_reliability.sql',import.meta.url),'utf8'));
  const row=store.raw.prepare('SELECT reply,cursor,format_version FROM deliveries').get()!;
  assert.deepEqual({...row},{reply:'old response',cursor:1,format_version:0});
  assert.equal(store.raw.prepare('SELECT retention_days FROM owner_settings').get()!.retention_days,7);
  assert.equal(store.raw.prepare('SELECT count(*) n FROM pending_plans').get()!.n,0);
});
