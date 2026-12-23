import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {startLab} from './web-dev.mjs';

const lab=await startLab(async()=>true);
let browser;
try{
  browser=await chromium.launch({channel:process.env.JARVIS_BROWSER||'chrome',headless:true,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-networking']});
  const context=await browser.newContext({viewport:{width:390,height:844}});
  const unexpected=[];
  await context.route(url=>url.origin!==lab.origin,r=>{
    unexpected.push(new URL(r.request().url()).protocol);return r.abort();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.name));
  const at=performance.now();
  assert.equal((await page.goto(lab.origin+'/app')).status(),403);
  await page.goto(lab.origin);
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  await click('Request local sign-in');await page.waitForURL(lab.origin+'/app');
  await page.getByLabel('Message').fill('Calculate 58 times 6');await click('Send');
  await page.locator('#feed article').last().getByText('348').waitFor();
  await click('Tasks');
  await page.getByLabel('New task').fill('<img src=x> Synthetic');
  await click('Add task');
  await page.locator('#notice').filter({hasText:/Task #\d+ created/}).waitFor();
  await click('Tasks');await page.getByText('<img src=x> Synthetic').waitFor();
  assert.equal(await page.locator('img').count(),0);
  page.once('dialog',d=>d.accept());await click('Complete');
  await page.getByText(/Synthetic · Task #\d+ done/).waitFor();
  await click('Memory');await page.getByText('No items on this page.').waitFor();
  await click('History');await page.getByText(/History is off/).waitFor();
  await click('Capabilities');await page.getByText(/owner-authenticated web/).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.setViewportSize({width:1200,height:830});
  await page.getByText('Local microphone check').click();
  const button=page.locator('#talk');
  await button.waitFor();
  await button.focus();await page.keyboard.down('Space');
  await page.getByText(/Recording · release/).waitFor();
  await page.waitForTimeout(1050);
  await page.keyboard.up('Space');
  await page.getByText(/Validated .*16 kHz/).waitFor();
  const duration=await page.locator('audio').evaluate(async audio=>{
    if(!audio.readyState)await new Promise(resolve=>audio.onloadedmetadata=resolve);
    await audio.play();audio.pause();return audio.duration;
  });
  assert.ok(duration>=0.25&&duration<=8);
  await click('Clear');assert.equal(await page.locator('audio').getAttribute('src'),null);
  await page.getByText('Back to workspace').click();
  await page.getByText('Sign out').click();await page.waitForURL(lab.origin+'/');
  assert.equal((await page.goto(lab.origin+'/app')).status(),403);
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('Browser smoke passed · '+browser.version()+' · synthetic microphone '+duration.toFixed(3)+' s · '+Math.round(performance.now()-at)+' ms including capture. No cloud providers.');
}finally{await browser?.close();await lab.close()}
