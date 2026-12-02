import { attachable, type Detail } from './intelligence.ts';
import type { Database, Memory } from './repository.ts';

export const fields = ['academic','business','project','ambition','goal','constraint','preference','working-style','decision-style','communication','profile'] as const;
export function fieldFor(question:string):string | undefined {
  if (!/\b(?:my|our|about me|am I)\b/i.test(question)) return;
  const matches: [RegExp,string][] = [[/business|agency|company/i,'business'],[/academic|study|studies|degree|course/i,'academic'],[/projects?/i,'project'],[/ambition/i,'ambition'],[/goals?/i,'goal'],[/constraint/i,'constraint'],[/working style/i,'working-style'],[/decision.{0,12}(?:style|preference)/i,'decision-style'],[/communicat/i,'communication'],[/prefer/i,'preference'],[/my profile|about me/i,'profile']];
  return matches.find(([pattern])=>pattern.test(question))?.[1];
}
export async function recallProfile(db:Database, owner:string, field:string) {
  const now=Math.floor(Date.now()/1000);
  const scope="owner=? AND profile_field IS NOT NULL AND (?='profile' OR profile_field IN (?,'profile')) AND archived IS NULL AND (archive_after IS NULL OR archive_after>?)";
  const params=[owner,field,field,now];
  const counts=await db.prepare('SELECT count(*) AS total,coalesce(sum(restricted),0) AS restricted FROM memories WHERE '+scope).bind(...params).first<{total:number;restricted:number}>();
  const rows=await db.prepare("SELECT * FROM memories WHERE "+scope+" AND confirmed=1 AND restricted=0 AND share_provider='gemini' ORDER BY (profile_field=?) DESC, CASE importance WHEN 'high' THEN 2 WHEN 'normal' THEN 1 ELSE 0 END DESC, updated_at DESC,id DESC LIMIT 4").bind(...params,field).all<Detail>();
  const records:Memory[]=[];
  let stale=false;
  for(const row of rows.results){
    const item=attachable(row,1000);
    if(item){records.push(item);stale ||= row.updated_at < now-90*86400;}
  }
  const status=records.length ? records.length+' authorized profile record(s) selected.'+(stale?' Some information is over 90 days old. Confirm it before relying on it.':'')
    : !counts?.total ? 'No active saved profile record for this field. Link an existing item with /profile link.'
    : counts.restricted===counts.total ? 'Matching profile information is restricted.'
    : rows.results.length ? 'Matching profile content was withheld by the sensitivity check.'
    : 'Matching profile records exist without an eligible Gemini grant. Inspect /profile.';
  return {records,status};
}
export async function profileCommand(db:Database, owner:string, args:string){
  const link=/^link (\d+) ([a-z-]+)$/i.exec(args);
  if(link && fields.some(f=>f===link[2])){
    const id=Number(link[1]);
    const item=await db.prepare('SELECT id FROM memories WHERE owner=? AND id=?').bind(owner,id).first();
    if(!item)return {text:'No such memory in your account.'};
    return {text:'Linked memory #'+id+' to '+link[2]+'. Its existing permissions apply.',changes:{writes:[db.prepare('UPDATE memories SET profile_field=? WHERE owner=? AND id=?').bind(link[2],owner,id)]}};
  }
  if(args && !fields.some(f=>f===args))return {text:'Use /profile [field] or /profile link ID FIELD. Fields: '+fields.join(', ')};
  const rows=await db.prepare('SELECT id,profile_field,confirmed,restricted,share_provider,updated_at FROM memories WHERE owner=? AND profile_field IS NOT NULL AND (?=\'\' OR profile_field=?) AND archived IS NULL AND (archive_after IS NULL OR archive_after>unixepoch()) ORDER BY id LIMIT 31').bind(owner,args,args).all<Detail & {profile_field:string}>();
  return {text:[...rows.results.slice(0,30).map(r=>'#'+r.id+' '+r.profile_field+' · '+(r.restricted?'restricted':r.confirmed && r.share_provider==='gemini'?'Gemini grant':'local only')+(r.updated_at<Date.now()/1000-90*86400?' · review age':'')),
    rows.results.length>30?'More records exist. Filter by field.':'',
    'Use /profile link ID FIELD, /view ID, /edit ID text, /share ID gemini or /restrict ID.'].filter(Boolean).join('\n')};
}
