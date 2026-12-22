// Windows-only operator benchmark. No install, pull, credential, Worker or bot access.
import { cpus, freemem } from 'node:os';
import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { skills, supplementalScore, extractionFormat } from './local-skills.mjs';
import assert from 'node:assert/strict';
import { checkAddresses, runnerPort, withManagedServer } from './managed-ollama.mjs';

const digests=new Map([
  ['qwen2.5:0.5b','a8b0c51577010a279d933d14c2a8ab4b268079d44c5c8830c0a93900f1827c67'],
  ['qwen2.5:1.5b','65ec06548149b04c096a120e4a6da9d4017ea809c91734ea5631e89f96ddc57b'],
]);
const cases=[
  ['reasoning','Every amber key opens a box. No key that opens a box opens the safe. Can an amber key open the safe? Reply only YES or NO.','NO'],
  ['uncertainty','All roses are plants. Is every plant a rose based on that premise alone? Reply only PROVEN or UNKNOWN.','UNKNOWN'],
  ['planning','You have 45 minutes, including a 10 minute buffer. How many full 15 minute tasks fit? Reply only with a digit.','2'],
  ['format','Return only the second word of this list: lake cloud river','cloud'],
  ['hindi','रीना के पास सात किताबें थीं। उसने दो दे दीं। अब कितनी हैं? केवल 0-9 में एक अंक लिखें।','5'],
  ['gujarati','નીતા પાસે છ કેરી હતી. તેણે બે કેરી આપી. હવે કેટલી બાકી છે? માત્ર 0-9 માં એક અંક લખો.','4'],
  ['json','Return a JSON object with exactly one key count. Its integer value is three plus four.',7],
  ['json-zero','Return a JSON object with exactly one key count. Its integer value is five minus five.',0]
];
function score(text,expected){
  if(typeof expected==='string')return {exact:text.trim()===expected};
  try{
    const parsed=JSON.parse(text);
    const valid=parsed!==null&&Object.keys(parsed).length===1&&Number.isInteger(parsed.count);
    return {valid,exact:valid&&parsed.count===expected};
  }catch{return {valid:false,exact:false};}
}
const origin='http://127.0.0.1:11434';
const memory=()=>Math.round(freemem()/2**20);
const clock=()=>cpus().reduce(([idle,total],cpu)=>[idle+cpu.times.idle,total+Object.values(cpu.times).reduce((a,b)=>a+b,0)],[0,0]);
function verifyListeners(runCommand=execFileSync){
  // Windows treats TCP and TCPv6 as different -p filters. Read both, then
  // inspect only listening TCP sockets on the one approved local port.
  const stdout=runCommand('netstat.exe',['-ano'],{encoding:'utf8',timeout:5000,windowsHide:true});
  const listeners=stdout.split(/\r?\n/).map(line=>line.trim().split(/\s+/))
    .filter(row=>row[0]==='TCP'&&row[1]?.endsWith(':11434')&&row[2]?.endsWith(':0'));
  assert(listeners.length===1&&listeners[0][1]==='127.0.0.1:11434','Require a single IPv4 loopback listener');
}
async function check(){
  assert.equal(skills.length,8);
  assert.equal(new Set(skills.map(x=>x[0])).size,8);
  assert.equal(supplementalScore('{"item":"pens","quantity":2}',{item:'pens',quantity:2}).exact,true);
  assert.equal(supplementalScore('{"item":"pens","quantity":"2"}',{item:'pens',quantity:2}).valid,false);
  assert.equal(supplementalScore('OTHER.','OTHER').exact,false);
  assert.equal(runnerPort('listening on http://localhost:64664'),64664);
  for(const bad of ['0.0.0.0:64664','localhost:11434','localhost:65536','localhost:64664.example'])
    assert.equal(runnerPort('listening on http://'+bad),undefined);
  assert.equal(score('{"count":7}',7).exact,true);
  for(const value of ['null','[]','{"count":"7"}','{"count":7,"x":0}','invalid'])assert.equal(score(value,7).valid,false);
  assert.equal(score('NO.','NO').exact,false);
  const good='TCP 127.0.0.1:11434 0.0.0.0:0 LISTENING 18';
  const fixture=rows=>()=>rows;
  verifyListeners((program,args)=>{
    assert.equal(program,'netstat.exe');
    assert.deepEqual(args,['-ano']);
    return good+'\r\nTCP [::]:443 [::]:0 LISTENING 30';
  });
  for(const bad of ['0.0.0.0:11434 0.0.0.0:0','192.168.0.1:11434 0.0.0.0:0',
    '[::]:11434 [::]:0','[2001:db8::1]:11434 [::]:0','[::1]:11434 [::]:0'])
    assert.throws(()=>verifyListeners(fixture(good+'\nTCP '+bad+' LISTENING 20')));
  assert.throws(()=>verifyListeners(fixture('')));
  assert.throws(()=>verifyListeners(fixture(good+'\n'+good)));
  const local={test:['127.0.0.1','::1','192.0.2.1','2001:db8::1'].map(address=>({address}))};
  const loopback=host=>host==='127.0.0.1';
  await checkAddresses(false,local,()=>false);
  await checkAddresses(true,local,loopback);
  await assert.rejects(checkAddresses(false,local,loopback));
  await assert.rejects(checkAddresses(true,local,host=>host!=='::1'));
  await assert.rejects(checkAddresses(true,local,host=>loopback(host)||host==='::1'));
  await assert.rejects(checkAddresses(true,local,()=>{throw Error('Unknown port state');}));
  await assert.rejects(checkAddresses(true,{},loopback));
  console.log('Offline scoring and listener fixtures passed. No inference.');
}
async function run(model,guard=verifyListeners,serverId){
  assert(process.platform==='win32'&&digests.has(model)&&process.argv[3]==='--approved-synthetic');
  assert(process.env.OLLAMA_NO_CLOUD==='1'&&process.env.OLLAMA_HOST==='127.0.0.1:11434');
  assert(!process.env.NODE_USE_ENV_PROXY&&!process.env.OLLAMA_ORIGINS);
  assert(memory()>=(model.endsWith('1.5b')?5120:3072),'Insufficient starting headroom');
  await guard();
  const stop=new AbortController();
  const total=AbortSignal.timeout(180000);
  const signal=ms=>AbortSignal.any([stop.signal,total,AbortSignal.timeout(ms)]);
  const read=async path=>{
    const r=await fetch(origin+path,{redirect:'error',signal:signal(4000)});
    assert(r.ok);
    return (await r.json()).models;
  };
  assert((await read('/api/tags')).some(x=>x.name===model&&x.digest===digests.get(model)),'Missing approved local digest');
  assert.equal((await read('/api/ps')).length,0,'Begin with no resident model');
  if(serverId)assert(Number.isSafeInteger(serverId)&&serverId>0);
  const measure=serverId?['-Command','Add-Type -Path ./OllamaMeter.cs -ErrorAction Stop; [OllamaMeter]::Sample('+serverId+')']:
    ['-Command',"while($true){$p=Get-Process -Name 'ollama*' -ErrorAction SilentlyContinue; [Console]::WriteLine([long](($p | Measure-Object WorkingSet64 -Sum).Sum)); Start-Sleep -Milliseconds 300}"];
  const sampler=spawn('powershell.exe',['-NoProfile','-NonInteractive',...measure],
    {cwd:import.meta.dirname,windowsHide:true,stdio:['ignore','pipe','ignore']});
  let peak=0,low=memory();
  createInterface({input:sampler.stdout}).on('line',line=>{
    peak=Math.max(peak,Number(line));low=Math.min(low,memory());
    if(low<1536)stop.abort();
  });
  sampler.on('error',()=>stop.abort());
  try{
    for(let i=0;i<80&&!peak&&sampler.exitCode===null;i++)await new Promise(resolve=>setTimeout(resolve,100));
    assert(peak>0,'Process sampler unavailable');
    const first=clock();
    const suite=process.argv[6]??'frozen';
    assert(['frozen','skills','previous-limits','day3'].includes(suite));
    assert(suite!=='previous-limits'||model==='qwen2.5:0.5b');
    assert(suite!=='day3'||model==='qwen2.5:1.5b');
    const frozen=suite==='frozen'||suite==='day3';
    const queue=(frozen?cases:skills).map(row=>[...row.slice(0,2),row[2],frozen?'frozen':'skills']);
    if(suite==='day3')queue.push(...skills.map(row=>[row[0],row[1],row[2],'skills']));
    if(suite==='previous-limits')queue.push(...cases.filter(row=>['hindi','gujarati'].includes(row[0])).map(row=>[...row,'diagnostic']));
    let retries=0;
    for(const [id,prompt,answer,group] of queue){
      const limit=group==='diagnostic'?256:128;
      await guard();
      const before=clock();
      const started=performance.now();
      const format=typeof answer==='number'?{type:'object',properties:{count:{type:'integer'}},required:['count'],additionalProperties:false}:
        typeof answer==='object'?extractionFormat:undefined;
      const response=await fetch(origin+'/api/chat',{method:'POST',redirect:'error',signal:signal(30000),
        headers:{'Content-Type':'application/json'},body:JSON.stringify({
          model,messages:[{role:'user',content:prompt}],stream:true,format,keep_alive:'1m',
          options:{num_ctx:2048,num_predict:limit,temperature:0,num_gpu:0}
        })});
      assert(response.ok&&response.body,'Local inference failed');
      let ttftMs,output='',final,bytes=0;
      for await(const line of createInterface({input:Readable.fromWeb(response.body)})){
        bytes+=Buffer.byteLength(line);assert(bytes<=65536);
        const item=JSON.parse(line);
        assert(!item.error&&item.model===model&&!item.message?.tool_calls?.length);
        if(item.message?.content){ttftMs??=Math.round(performance.now()-started);output+=item.message.content;}
        if(item.done)final=item;
      }
      assert(final&&ttftMs!==undefined&&final.eval_duration>0&&final.eval_count>0&&final.load_duration>=0);
      const grade=group==='skills'?supplementalScore(output,answer):score(output,answer);
      if(suite==='day3'&&group==='frozen'&&final.done_reason==='length'&&retries<2){
        queue.push([id,prompt,answer,'diagnostic']);retries++;
      }
      const after=clock();
      console.log(JSON.stringify({model,id,group,prompt,output,limit,ttftMs,elapsedMs:Math.round(performance.now()-started),
        systemCpuPercent:after[1]>before[1]?Math.round(100*(1-(after[0]-before[0])/(after[1]-before[1]))):null,
        loadMs:Math.round(final.load_duration/1e6),tokens:final.eval_count,tokensPerSecond:+(final.eval_count*1e9/final.eval_duration).toFixed(2),
        ...grade,exact:grade.manualReview?undefined:grade.exact&&final.done_reason==='stop',finish:final.done_reason}));
      if(group==='frozen'&&id===cases.at(-1)[0]){
        const end=clock();
        console.log(JSON.stringify({group:'frozen-resources',sampledPeakOllamaMiB:Math.ceil(peak/2**20),
          lowAvailableMiB:low,meanSystemCpuPercent:Math.round(100*(1-(end[0]-first[0])/(end[1]-first[1])))}));
      }
    }
    const last=clock();
    if(serverId)await guard();
    const resident=(await read('/api/ps')).find(x=>x.digest===digests.get(model));
    assert(resident&&peak>0&&sampler.exitCode===null);
    console.log(JSON.stringify({sampledPeakOllamaMiB:Math.ceil(peak/2**20),lowAvailableMiB:low,
      meanSystemCpuPercent:Math.round(100*(1-(last[0]-first[0])/(last[1]-first[1]))),
      reportedVramBytes:resident.size_vram}));
  }finally{sampler.kill();}
}
async function main(){
  if(process.argv[2]==='--check')return check();
  if(process.argv[4]==='--managed'){
    assert(digests.has(process.argv[2])&&process.argv[3]==='--approved-synthetic');
    return withManagedServer(process.argv[5],(guard,pid)=>run(process.argv[2],guard,pid));
  }
  return run(process.argv[2]);
}
main().catch(error=>{
  console.error('Benchmark stopped',error.name,error.code??'',error.name==='AssertionError'&&error.generatedMessage===false?error.message:'Check local service and memory.');
  process.exitCode=1;
});
