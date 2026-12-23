const button=document.getElementById('talk'),statusLine=document.getElementById('result');
const audio=document.querySelector('audio');
let session,preview;
const supported=window.isSecureContext&&navigator.mediaDevices?.getUserMedia&&
  window.AudioWorkletNode&&window.AudioContext&&window.OfflineAudioContext;
if(!supported)statusLine.textContent='This browser cannot run the microphone test.';
button.disabled=!supported;

function release(s){
  clearTimeout(s.timer);
  s.stream?.getTracks().forEach(track=>track.stop());
  s.node?.disconnect();s.node?.port.close();
  if(s.context?.state!=='closed')s.context?.close().catch(()=>{});
}
function clear(){
  audio.pause();audio.removeAttribute('src');
  if(preview)URL.revokeObjectURL(preview);
  preview=undefined;
}
function cancel(){
  const s=session;session=undefined;
  if(s){s.abort.abort();release(s);s.samples?.fill(0)}
  clear();button.disabled=!supported;
}
async function stop(){
  const s=session;
  if(!s||s.finishing)return;
  s.finishing=true;button.disabled=true;
  release(s);
  if(!s.samples||s.n<s.rate/4){
    cancel();statusLine.textContent='Hold for at least a quarter second after recording starts.';return;
  }
  // Drop the stream reference before offline rendering. A late permission
  // result is still stopped by the session identity check in start().
  s.stream=undefined;
  const length=Math.min(128000,Math.floor(s.n*16000/s.rate));
  const offline=new OfflineAudioContext(1,length,16000);
  const input=offline.createBuffer(1,s.n,s.rate);
  input.copyToChannel(s.samples.subarray(0,s.n),0);s.samples.fill(0);
  const source=offline.createBufferSource();source.buffer=input;source.connect(offline.destination);
  let wav,pcm;
  try{
    source.start();const rendered=await offline.startRendering();if(session!==s)return;
    pcm=rendered.getChannelData(0);
    wav=new Uint8Array(44+2*pcm.length);const v=new DataView(wav.buffer);
    const label=(i,str)=>wav.set(new TextEncoder().encode(str),i);
    label(0,'RIFF');label(8,'WAVEfmt ');label(36,'data');
    for(const [i,n] of [[4,wav.length-8],[16,16],[24,16000],[28,32000],[40,wav.length-44]])v.setUint32(i,n,true);
    for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,n,true);
    pcm.forEach((value,i)=>v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,value))*32767),true));
    const r=await fetch('/lab/check',{method:'POST',headers:{'Content-Type':'audio/wav','Idempotency-Key':crypto.randomUUID()},
      body:wav,signal:AbortSignal.any([s.abort.signal,AbortSignal.timeout(5000)]),redirect:'error'});
    if(!r.ok)throw Error();
    const info=await r.json();if(session!==s)return;
    preview=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));audio.src=preview;
    statusLine.textContent='Validated '+info.duration.toFixed(2)+' s · 16 kHz mono PCM. No transcription requested.';
  }catch{if(session===s)statusLine.textContent='Local validation failed.'}
  finally{
    input.getChannelData(0).fill(0);pcm?.fill(0);wav?.fill(0);
    if(session===s){session=undefined;button.disabled=false}
  }
}
async function start(){
  if(session||button.disabled)return;
  clear();const s=session={n:0,abort:new AbortController()};
  statusLine.textContent='Waiting for microphone access…';
  try{
    s.context=new AudioContext();s.rate=s.context.sampleRate;
    if(s.rate>192000||s.rate<8000)throw Error();
    await s.context.resume();if(session!==s)return;
    await s.context.audioWorklet.addModule('/lab/capture.js');if(session!==s)return;
    const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:1}});
    if(session!==s){stream.getTracks().forEach(t=>t.stop());return}
    s.stream=stream;
    s.samples=new Float32Array(8*s.rate);
    s.node=new AudioWorkletNode(s.context,'bounded-recording',{channelCount:1,channelCountMode:'explicit'});
    s.node.port.onmessage=({data})=>{
      if(session!==s||s.finishing)return;
      if(data===null){void stop();return}
      s.samples.set(data,s.n);s.n+=data.length;
    };
    s.context.createMediaStreamSource(stream).connect(s.node);
    s.node.connect(s.context.destination); // processor output is silent
    s.timer=setTimeout(stop,8000);statusLine.textContent='Recording · release to check';
  }catch{if(session===s){cancel();statusLine.textContent='Microphone permission or audio processing unavailable.'}}
}
button.onpointerdown=e=>{if(e.isPrimary&&e.button===0){button.setPointerCapture(e.pointerId);void start()}};
button.onpointerup=stop;
button.onpointercancel=cancel;
button.onkeydown=e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();void start()}};
button.onkeyup=e=>{if(e.code==='Space')void stop()};
document.getElementById('clear').onclick=()=>{cancel();statusLine.textContent='Cleared.'};
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
window.addEventListener('pagehide',cancel);
window.addEventListener('blur',()=>{if(session?.stream&&!session.finishing)cancel()});
