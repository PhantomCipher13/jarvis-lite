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
    final=view.getBigInt64(at+6,true);
    if(final>BigInt(48000*(MAX_SECONDS+1)))throw Error('Duration limit');
    end=!!(flags&4);at=start+length;page++;
  }
  if(!end||page<2||final<=0n||Math.abs(Number(final)/48000-note.seconds)>1)throw Error('Invalid duration');
}
