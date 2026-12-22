// Optional benchmark-only mode for Windows sessions without a visible socket table.
// Start a verified portable CLI, never attach to an existing service.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir,realpath } from 'node:fs/promises';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

const local='127.0.0.1';
const port=11434;
const origin=local+':'+port;

// Check this machine's own addresses only. Silence, missing visibility and
// unexpected errors cannot be taken as evidence of a closed port.
function listening(host,targetPort=port){
  return new Promise((resolve,reject)=>{
    const socket=connect({host,port:targetPort});
    socket.setTimeout(4500);
    socket.once('timeout',()=>socket.destroy(new Error('Listener check timed out')));
    socket.once('connect',()=>{socket.destroy();resolve(true);});
    socket.once('error',e=>e.code==='ECONNREFUSED'?resolve(false):reject(e));
  });
}

export function runnerPort(line){
  const match=/listening on http:\/\/localhost:(\d{4,5})(?:\s|"|$)/i.exec(line);
  const n=Number(match?.[1]);
  return n>=49152&&n<=65535?n:undefined;
}

export async function checkAddresses(running,interfaces=networkInterfaces(),probe=listening){
  const hosts=new Set(Object.values(interfaces).flat().map(x=>x.address));
  assert(hosts.has(local)&&hosts.has('::1')&&hosts.size<=32,'Cannot verify local interfaces');
  await Promise.all([...hosts].map(async host=>{
    assert.equal(await probe(host),running&&host===local,'Unexpected local port state');
  }));
}

export async function withManagedServer(directory,operation){
  assert(process.platform==='win32'&&directory&&process.env.OLLAMA_HOST===origin&&process.env.OLLAMA_NO_CLOUD==='1');
  assert(!process.env.NODE_USE_ENV_PROXY&&!process.env.OLLAMA_ORIGINS);
  const root=await realpath(directory);
  const exe=join(root,'runtime','ollama.exe');
  const hash=createHash('sha256');
  for await(const bytes of createReadStream(exe))hash.update(bytes);
  assert.equal(hash.digest('hex'),process.env.JARVIS_OLLAMA_EXE_SHA256,'Portable CLI digest mismatch');
  const home=join(root,'home');
  await mkdir(home,{recursive:true});
  const env={SystemRoot:process.env.SystemRoot,Path:join(process.env.SystemRoot,'System32'),
    USERPROFILE:home,HOME:home,TEMP:home,TMP:home,LOCALAPPDATA:home,APPDATA:home,
    OLLAMA_MODELS:join(root,'models'),OLLAMA_HOST:origin,OLLAMA_NO_CLOUD:'1',OLLAMA_NUM_PARALLEL:'1',
    OLLAMA_MAX_LOADED_MODELS:'1',OLLAMA_CONTEXT_LENGTH:'2048',CUDA_VISIBLE_DEVICES:'-1',ROCR_VISIBLE_DEVICES:'-1'};
  await checkAddresses(false);
  const proc=spawn(exe,['serve'],{cwd:home,env,windowsHide:true,stdio:['ignore','pipe','pipe']});
  let ready=false,failed=false,runner;
  proc.once('error',()=>{failed=true;});
  for(const pipe of [proc.stderr,proc.stdout]){
    createInterface({input:pipe}).on('line',line=>{
      if(!/Listening on /i.test(line))return;
      if(/Listening on 127\.0\.0\.1:11434(?:\s|"|$)/i.test(line))ready=true;
      else if(ready&&runnerPort(line)&&!runner)runner=runnerPort(line);
      else failed=true;
    });
  }
  const alive=()=>!failed&&proc.exitCode===null&&proc.signalCode===null;
  try{
    for(let i=0;i<150&&alive()&&!ready;i++)await delay(100);
    assert(ready&&alive(),'Could not verify loopback startup');
    const guard=async()=>{
      await Promise.all([checkAddresses(true),runner&&checkAddresses(true,networkInterfaces(),host=>listening(host,runner))]);
      assert(ready&&alive(),'Dedicated process unavailable');
    };
    await guard();
    return await operation(guard,proc.pid);
  }finally{
    if(proc.exitCode===null&&proc.signalCode===null)proc.kill();
    for(let i=0;i<40&&proc.exitCode===null&&proc.signalCode===null;i++)await delay(100);
    await checkAddresses(false);
  }
}
