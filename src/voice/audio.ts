// Telegram voice notes are single-stream Ogg Opus. Telegram's duration is also
// checked against the final 48 kHz granule before bytes leave the Worker.
export const MAX_BYTES = 384 * 1024;
export const MAX_SECONDS = 30;

export interface VoiceNote { fileId:string; uniqueId?:string; size:number; seconds:number }
export function voiceNote(data:Record<string,unknown>):VoiceNote | undefined {
  const {file_id:id,file_size:size,duration:seconds,mime_type:mime}=data;
  if(typeof id!=='string'||!/^[-\w]{1,200}$/.test(id)||mime!=='audio/ogg'||
    typeof size!=='number'||!Number.isSafeInteger(size)||size<47||size>MAX_BYTES||
    typeof seconds!=='number'||!Number.isInteger(seconds)||seconds<1||seconds>MAX_SECONDS)return;
  const unique=data.file_unique_id;
  if(unique!==undefined&&(typeof unique!=='string'||!/^[-\w]{1,200}$/.test(unique)))return;
  return {fileId:id,size,seconds,...(unique?{uniqueId:unique}:{})};
}

export async function readBytes(response:Response,cap:number):Promise<Uint8Array<ArrayBuffer>> {
  if(!response.ok||!response.body||Number(response.headers.get('content-length'))>cap)throw Error('Invalid response');
  const reader=response.body.getReader(), bytes=new Uint8Array(cap);
  let length=0;
  try {
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(value.length>cap-length){await reader.cancel();throw Error('Size limit');}
      bytes.set(value,length);length+=value.length;
    }
  } finally {reader.releaseLock();}
  return bytes.slice(0,length);
}
export class AudioError extends Error {
  readonly code:'OGG'|'OPUS'|'TIME';
  constructor(code:AudioError['code']){super(code);this.code=code;}
}
export function validateOpus(bytes:Uint8Array,note:VoiceNote){
  if(bytes.length!==note.size)throw Error('Size mismatch');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const ascii=(at:number,n:number)=>String.fromCharCode(...bytes.subarray(at,at+n));
  let at=0,serial=0,page=0,end=false,final=0;
  let origin:number|undefined;
  // Count decoded Opus frame time as well as inspecting container timestamps.
  // Only a packet prefix is needed, including when a packet spans Ogg pages.
  const prefix=new Uint8Array(19);
  let packet=0,packetBytes=0,samples=0,preSkip=0;
  function finishPacket(){
    if(packet===0){
      if(packetBytes<19||String.fromCharCode(...prefix.subarray(0,8))!=='OpusHead')throw new AudioError('OPUS');
      preSkip=prefix[10]+256*prefix[11];if(preSkip>5760)throw new AudioError('OPUS');
    }else if(packet===1){
      if(packetBytes<16||String.fromCharCode(...prefix.subarray(0,8))!=='OpusTags')throw new AudioError('OPUS');
    }else{
      if(!packetBytes)throw new AudioError('OPUS');
      const toc=prefix[0],mode=(toc>>3)&3,code=toc&3;
      const frame=toc&128?120<<mode:(toc&96)===96?(toc&8?960:480):[480,960,1920,2880][mode];
      const count=code===0?1:code===3?(packetBytes>1?prefix[1]&63:0):2;
      if(!count||frame*count>5760)throw new AudioError('OPUS');
      samples+=frame*count;
      if(samples>48000*(MAX_SECONDS+1)+preSkip)throw new AudioError('TIME');
    }
    packet++;packetBytes=0;
  }
  while(at<bytes.length){
    if(end||at+27>bytes.length||ascii(at,4)!=='OggS'||bytes[at+4]!==0)throw new AudioError('OGG');
    const flags=bytes[at+5],count=bytes[at+26],start=at+27+count;
    if(start>bytes.length||view.getUint32(at+18,true)!==page)throw new AudioError('OGG');
    let length=0;for(let i=0;i<count;i++)length+=bytes[at+27+i];
    if(start+length>bytes.length)throw new AudioError('OGG');
    const id=view.getUint32(at+14,true);
    if(page===0){
      if(flags!==2||length<19||ascii(start,8)!=='OpusHead'||bytes[start+8]!==1||
        bytes[start+9]<1||bytes[start+9]>2)throw new AudioError('OPUS');
      serial=id;
    }else if(id!==serial||(flags&2))throw new AudioError('OGG');
    if(!!(flags&1)!==(packetBytes>0))throw new AudioError('OGG');
    let pos=start;
    const previousSamples=samples;
    for(let i=0;i<count;i++){
      const size=bytes[at+27+i],copy=Math.min(size,prefix.length-packetBytes);
      if(copy>0)prefix.set(bytes.subarray(pos,pos+copy),packetBytes);
      packetBytes+=size;pos+=size;
      if(size<255)finishPacket();
    }
    const granule=view.getBigInt64(at+6,true);
    if(granule>BigInt(48000*(MAX_SECONDS+1)))throw new AudioError('TIME');
    if(samples>previousSamples){
      // RFC 7845 §§4.4–4.5: allow a bounded initial timestamp offset.
      // Once established it cannot change. Only the last page can trim audio.
      if(granule<0n)throw new AudioError('TIME');
      const position=Number(granule);
      origin??=Math.max(0,position-samples);
      final=position-origin;
      if(final<previousSamples||final>samples||(!(flags&4)&&final!==samples))throw new AudioError('TIME');
    }else if(flags&4)throw new AudioError('OGG');
    end=!!(flags&4);at=start+length;page++;
  }
  if(!end||packet<3||packetBytes)throw new AudioError('OGG');
  if(final<=preSkip||Math.abs((samples-preSkip)/48000-note.seconds)>1||Math.abs((final-preSkip)/48000-note.seconds)>1)throw new AudioError('TIME');
}
