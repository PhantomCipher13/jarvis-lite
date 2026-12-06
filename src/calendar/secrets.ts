const encoder=new TextEncoder();
const b64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode=(text:string)=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export const nonce=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
export async function digest(value:string){return b64(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))));}
async function key(secret:string){
  const raw=decode(secret);if(raw.length!==32)throw Error('Invalid encryption key');
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
export async function seal(secret:string,label:string,plain:string){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(label)},await key(secret),encoder.encode(plain));
  return b64(iv)+'.'+b64(new Uint8Array(data));
}
export async function unseal(secret:string,label:string,box:string){
  const [iv,data]=box.split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(iv),additionalData:encoder.encode(label)},await key(secret),decode(data)));
}
