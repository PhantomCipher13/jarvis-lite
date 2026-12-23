import assert from 'node:assert/strict';
import test from 'node:test';
import {maxBytes,validate} from '../scripts/lab/wav.mjs';

function fixture(length:number){
  const b=Buffer.alloc(length);
  b.write('RIFF');b.write('WAVEfmt ',8);b.write('data',36);
  for(const [i,n] of [[4,length-8],[16,16],[24,16000],[28,32000],[40,length-44]])b.writeUInt32LE(n,i);
  for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])b.writeUInt16LE(n,i);
  return b;
}
test('local microphone validation accepts only bounded canonical mono PCM',()=>{
  assert.deepEqual(validate(fixture(8044)),{duration:0.25,samples:4000});
  assert.deepEqual(validate(fixture(maxBytes)),{duration:8,samples:128000});
  for(const n of [8042,8045,maxBytes+2])assert.equal(validate(fixture(n)),undefined);
  for(const offset of [0,4,8,12,16,20,22,24,28,32,34,36,40]){
    const b=fixture(32044);b[offset]^=1;
    assert.equal(validate(b),undefined);
  }
});
