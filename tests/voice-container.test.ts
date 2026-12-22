import assert from 'node:assert/strict';
import test from 'node:test';
import {validateOpus,voiceNote} from '../src/voice/audio.ts';

// Synthetic, no recorded audio. Mono Opus silence, 48 kHz granules, pre-skip,
// a continued tags packet, multiple packets per page and a trimmed final page.
function page(sequence:number,flags:number,granule:number,lacing:number[],body:number[]){
  const bytes=new Uint8Array([79,103,103,83,0,flags,...Array(20).fill(0),lacing.length,...lacing,...body]);
  const view=new DataView(bytes.buffer);
  view.setBigInt64(6,BigInt(granule),true);
  view.setUint32(14,7123,true);view.setUint32(18,sequence,true);
  let crc=0;
  for(const byte of bytes){
    crc^=byte<<24;
    for(let bit=0;bit<8;bit++)crc=crc&0x80000000?(crc<<1)^0x04c11db7:crc<<1;
  }
  view.setUint32(22,crc>>>0,true);
  return [...bytes];
}
function fixture(offset=0,delta=0,frameCount=1,lastPackets=26){
  const enc=new TextEncoder();
  const header=[...enc.encode('OpusHead'),1,1,56,1,128,187,0,0,0,0,0];
  const comment=[...enc.encode('OpusTags'),4,0,0,0,...enc.encode('demo'),0,0,0,0,...Array(250).fill(0)];
  const packet=frameCount===1?[0xf8,255,254]:[0xfb,frameCount,...Array(frameCount).fill([255,254]).flat()];
  const data=(index:number,count:number,flags:number,end:number)=>page(index,flags,end,
    Array(count).fill(packet.length),Array(count).fill(packet).flat());
  return new Uint8Array([...page(0,2,0,[19],header),...page(1,0,-1,[255],comment.slice(0,255)),
    ...page(2,1,0,[comment.length-255],comment.slice(255)),
    ...data(3,25,0,offset+24000*frameCount),...data(4,lastPackets,4,offset+48960*frameCount-200+delta)]);
}
function verify(bytes:Uint8Array,seconds=1){
  validateOpus(bytes,{fileId:'mock',size:bytes.length,seconds});
}
test('bounded nonzero first audio granule, continued tags and end trimming',()=>{
  verify(fixture());verify(fixture(3840));verify(fixture(0,0,2),2);
  verify(fixture(3840),2); // same note, integer duration rounded up
  assert.throws(()=>verify(fixture(3840),4));
  assert.throws(()=>verify(fixture(3840,201)));
  assert.throws(()=>verify(fixture(3840,-26000)));
  assert.throws(()=>verify(fixture(0,0,7),7),{code:'OPUS'});
  assert.throws(()=>verify(fixture(0,0,6,240),30),{code:'TIME'}); // excess frames hidden by a short final granule
  assert.throws(()=>verify(fixture(48000*32)));
});
test('Telegram duration, byte and MIME limits still precede file lookup',()=>{
  const data={file_id:'fixture',file_size:1234,mime_type:'audio/ogg',duration:30};
  assert.ok(voiceNote(data));
  for(const changes of [{duration:0},{duration:31},{duration:1.2},{file_size:393217},{mime_type:'audio/mpeg'}])
    assert.equal(voiceNote({...data,...changes}),undefined);
});
