// AudioWorklet. Stop forwarding samples even if the UI thread stalls.
class BoundedRecording extends AudioWorkletProcessor {
  remaining=8*sampleRate;
  process(inputs){
    const samples=inputs[0]?.[0];
    if(!samples||this.remaining<=0)return false;
    const block=samples.slice(0,this.remaining);
    this.remaining-=block.length;
    this.port.postMessage(block,[block.buffer]);
    if(!this.remaining)this.port.postMessage(null);
    return this.remaining>0;
  }
}
registerProcessor('bounded-recording',BoundedRecording);
