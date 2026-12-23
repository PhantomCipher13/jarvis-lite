// Accept only our canonical PCM layout. Do not scan arbitrary RIFF chunks.
export const rate=16000, seconds=8, maxBytes=44+rate*seconds*2;
export function validate(bytes){
  if(bytes.length<44+rate/2||bytes.length>maxBytes||bytes.length%2)return;
  const ascii=(i,n)=>bytes.toString('latin1',i,i+n);
  if(ascii(0,4)!=='RIFF'||ascii(8,8)!=='WAVEfmt '||ascii(36,4)!=='data'||
    bytes.readUInt32LE(4)!==bytes.length-8||bytes.readUInt32LE(16)!==16||
    bytes.readUInt16LE(20)!==1||bytes.readUInt16LE(22)!==1||bytes.readUInt32LE(24)!==rate||
    bytes.readUInt32LE(28)!==rate*2||bytes.readUInt16LE(32)!==2||bytes.readUInt16LE(34)!==16||
    bytes.readUInt32LE(40)!==bytes.length-44)return;
  return {samples:(bytes.length-44)/2,duration:(bytes.length-44)/(rate*2)};
}
