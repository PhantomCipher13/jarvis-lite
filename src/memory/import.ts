import { categories, type Category, type Database, type Lease } from './repository.ts';
import { fields } from './profile.ts';
import { inferTopic } from './intelligence.ts';
import { looksLikeCredential } from '../security/input.ts';

interface Entry {category:Category;text:string;field?:string}
function validate(raw:string):Entry[] | undefined {
  let parsed:unknown;
  try { parsed=JSON.parse(raw); } catch { return; }
  if(!Array.isArray(parsed)||!parsed.length||parsed.length>8)return;
  const entries:Entry[]=[];
  for(const value of parsed){
    if(!value || Object.keys(value).some(k=>!['text','category','field'].includes(k)) || !categories.includes(value.category) ||
       typeof value.text!=='string'||!value.text.trim()||value.text.length>1200||looksLikeCredential(value.text) ||
       (value.field!==undefined && !fields.some(f=>f===value.field)))return;
    entries.push({...value,text:value.text.trim()});
  }
  return entries;
}
async function inspect(db:Database,owner:string,entries:Entry[]){
  const fresh:Entry[]=[];let duplicates=0,conflicts=0;
  for(const e of entries){
    const topic=inferTopic(e.text);
    const query=await db.prepare("SELECT max(lower(trim(text))=lower(?)) AS duplicate,max(?<>'' AND lower(topic)=lower(?) AND lower(trim(text))<>lower(?)) AS conflict FROM memories WHERE owner=? AND category=?").bind(e.text,topic,topic,e.text,owner,e.category).first<{duplicate:number;conflict:number}>();
    const prior=fresh.filter(v=>v.category===e.category);
    if(query?.duplicate||prior.some(v=>v.text.toLowerCase()===e.text.toLowerCase()))duplicates++;
    else if(query?.conflict||prior.some(v=>topic && inferTopic(v.text)===topic))conflicts++;
    else fresh.push(e);
  }
  return {fresh,duplicates,conflicts};
}
export async function importCommand(db:Database,lease:Lease,args:string){
  const owner=lease.owner;
  const clear=db.prepare('DELETE FROM import_previews WHERE owner=?').bind(owner);
  if(args==='cancel')return {text:'Import preview cancelled.',changes:{writes:[clear]}};
  const confirm=/^confirm ([0-9a-f-]{36})$/.exec(args);
  let payload=args;
  if(confirm){
    const row=await db.prepare('SELECT payload FROM import_previews WHERE owner=? AND expires_at>unixepoch()').bind(owner).first<{payload:string}>();
    if(!row)return {text:'No active import preview.'};
    const draft=JSON.parse(row.payload);
    if(draft.token!==confirm[1])return {text:'Confirmation does not match the current preview.'};
    payload=draft.input;
  }
  const entries=validate(payload);
  if(!entries)return {text:'Import rejected as a batch; 0 saved. Supply a JSON array of 1–8 records with category, text (1–1200 characters) and optional field.'};
  const {fresh,duplicates,conflicts}=await inspect(db,owner,entries);
  const counts=fresh.length+' new, '+duplicates+' duplicate(s), '+conflicts+' conflict(s).';
  if(conflicts||!fresh.length)return {text:'0 imported. '+counts,changes:{writes:[clear]}};
  if(!confirm){
    const token=crypto.randomUUID();
    return {text:'Preview: '+counts+'\n'+fresh.map((e,i)=>(i+1)+'. '+e.category+(e.field?' / '+e.field:'')+' · '+e.text.length+' characters').join('\n')+'\nNo Gemini grants. Within 15 minutes use /import confirm '+token+' or /import cancel.',changes:{writes:[db.prepare('INSERT OR REPLACE INTO import_previews(owner,payload,expires_at) VALUES(?,?,unixepoch()+900)').bind(owner,JSON.stringify({input:payload,token}))]}};
  }
  const writes=fresh.map((e,i)=>db.prepare("INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,topic,profile_field) VALUES(?,?,?,?,unixepoch(),unixepoch(),'owner',?,?)").bind(owner,1000000000000+lease.memoryId*8+i,e.category,e.text,inferTopic(e.text),e.field??null));
  return {text:'Imported '+fresh.length+'; skipped '+duplicates+' duplicate(s); rejected 0. Sharing is off.',changes:{writes:[...writes,clear]}};
}
