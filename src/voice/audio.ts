// Telegram voice notes are single-stream Ogg Opus. Telegram's duration is also
// checked against the final 48 kHz granule before bytes leave the Worker.
export const MAX_BYTES = 384 * 1024;
export const MAX_SECONDS = 30;

export interface VoiceNote { fileId:string; size:number; seconds:number }
export function voiceNote(data:Record<string,unknown>):VoiceNote | undefined {
  const {file_id:id,file_size:size,duration:seconds,mime_type:mime}=data;
  if(typeof id!=='string'||!/^[-\w]{1,200}$/.test(id)||mime!=='audio/ogg'||
    typeof size!=='number'||!Number.isSafeInteger(size)||size<47||size>MAX_BYTES||
    typeof seconds!=='number'||!Number.isInteger(seconds)||seconds<1||seconds>MAX_SECONDS)return;
  return {fileId:id,size,seconds};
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
export function validateOpus(bytes:Uint8Array,note:VoiceNote){
  if(bytes.length!==note.size)throw Error('Size mismatch');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const ascii=(at:number,n:number)=>String.fromCharCode(...bytes.subarray(at,at+n));
  let at=0,serial=0,page=0,end=false,final=0n;
  // Count decoded Opus frame time as well as inspecting container timestamps.
  // Only a packet prefix is needed, including when a packet spans Ogg pages.
  const prefix=new Uint8Array(19);
  let packet=0,packetBytes=0,samples=0,preSkip=0;
  function finishPacket(){
    if(packet===0){
      if(packetBytes<19||String.fromCharCode(...prefix.subarray(0,8))!=='OpusHead')throw Error('Missing Opus header');
      preSkip=prefix[10]+256*prefix[11];if(preSkip>5760)throw Error('Invalid pre-skip');
    }else if(packet===1){
      if(packetBytes<16||String.fromCharCode(...prefix.subarray(0,8))!=='OpusTags')throw Error('Missing Opus tags');
    }else{
      if(!packetBytes)throw Error('Empty frame');
      const toc=prefix[0],mode=(toc>>3)&3,code=toc&3;
      const frame=toc&128?120<<mode:(toc&96)===96?(toc&8?960:480):[480,960,1920,2880][mode];
      const count=code===0?1:code===3?(packetBytes>1?prefix[1]&63:0):2;
      if(!count||frame*count>5760)throw Error('Invalid Opus frame count');
      samples+=frame*count;
      if(samples>48000*(MAX_SECONDS+1)+preSkip)throw Error('Audio frame duration limit');
    }
    packet++;packetBytes=0;
  }
  while(at<bytes.length){
    if(end||at+27>bytes.length||ascii(at,4)!=='OggS'||bytes[at+4]!==0)throw Error('Invalid Ogg');
    const flags=bytes[at+5],count=bytes[at+26],start=at+27+count;
    if(start>bytes.length||view.getUint32(at+18,true)!==page)throw Error('Invalid page');
    let length=0;for(let i=0;i<count;i++)length+=bytes[at+27+i];
    if(start+length>bytes.length)throw Error('Invalid length');
    const id=view.getUint32(at+14,true);
    if(page===0){
      if(flags!==2||length<19||ascii(start,8)!=='OpusHead'||bytes[start+8]!==1||
        bytes[start+9]<1||bytes[start+9]>2)throw Error('Invalid Opus');
      serial=id;
    }else if(id!==serial||(flags&2))throw Error('Multiple streams');
    if(!!(flags&1)!==(packetBytes>0))throw Error('Broken packet continuation');
    let pos=start;
    for(let i=0;i<count;i++){
      const size=bytes[at+27+i],copy=Math.min(size,prefix.length-packetBytes);
      if(copy>0)prefix.set(bytes.subarray(pos,pos+copy),packetBytes);
      packetBytes+=size;pos+=size;
      if(size<255)finishPacket();
    }
    final=view.getBigInt64(at+6,true);
    if(final>BigInt(48000*(MAX_SECONDS+1)))throw Error('Duration limit');
    end=!!(flags&4);at=start+length;page++;
  }
  if(!end||packet<3||packetBytes||final<=0n||Number(final)>samples||Math.abs((samples-preSkip)/48000-note.seconds)>1||Math.abs((Number(final)-preSkip)/48000-note.seconds)>1)throw Error('Invalid duration');
}
