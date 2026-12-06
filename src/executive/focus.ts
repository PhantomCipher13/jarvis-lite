import {localClock,mutation,requireInput,settings,type ExecutiveContext} from './common.ts';
import type {Database} from '../memory/repository.ts';

export async function focusReport(db:Database,owner:string){
  const on=await db.prepare('SELECT enabled FROM focus_settings WHERE owner=? AND enabled=1').bind(owner).first();
  if(!on)return null;
  const clock=localClock((await settings(db,owner)).timezone);
  const dates=await db.prepare("SELECT id,due FROM executive_tasks WHERE owner=? AND status='open' AND due<>'' ORDER BY due,id LIMIT 5").bind(owner).all<{id:number;due:string}>();
  const missed=await db.prepare('SELECT id,day FROM commitments WHERE owner=? AND missed=1 ORDER BY day DESC LIMIT 4').bind(owner).all<{id:number;day:string}>();
  const repeated=await db.prepare("SELECT t.id,count(*) n FROM executive_tasks t JOIN focus_deferrals f ON f.owner=t.owner AND f.task=t.id WHERE t.owner=? AND t.status='open' AND t.priority='high' GROUP BY t.id HAVING count(*)>=2 ORDER BY n DESC LIMIT 4").bind(owner).all<{id:number;n:number}>();
  const shared=await db.prepare("SELECT g.target_date,count(*) n FROM executive_goals g JOIN memories m ON m.owner=g.owner AND m.id=g.id WHERE g.owner=? AND g.target_date>=? AND m.restricted=0 AND m.archived IS NULL AND (m.archive_after IS NULL OR m.archive_after>unixepoch()) GROUP BY g.target_date HAVING count(*)>1 ORDER BY g.target_date LIMIT 3").bind(owner,clock.day).all<{target_date:string;n:number}>();
  const plan=await db.prepare('SELECT day,deferred_count FROM day_plans WHERE owner=? AND day>=?').bind(owner,clock.day).first<{day:string;deferred_count:number|null}>();
  const deferred=plan?.deferred_count??0;
  return ['Focus review · '+clock.day,
    'Observed deadlines (open tasks): '+(dates.results.map(t=>'#'+t.id+' '+t.due+(t.due<clock.day?' overdue':'')).join(', ')||'none recorded'),
    'Owner-reported missed commitments: '+(missed.results.map(c=>'#'+c.id+' '+c.day).join(', ')||'none reported; attendance unknown'),
    plan&&plan.deferred_count!==null?'Last plan for '+plan.day+' deferred '+deferred+' task(s).':'Available time unknown. Set a window with /today.',
    'High priorities deferred on distinct planned dates: '+(repeated.results.map(r=>'#'+r.id+' on '+r.n+' dates').join(', ')||'none recorded'),
    'Goals sharing a target date: '+(shared.results.map(g=>g.n+' on '+g.target_date).join(', ')||'none recorded'),
    deferred||repeated.results.length||shared.results.length?'Possible capacity conflict. Shorten one task, renegotiate a target date, or choose a priority before replanning. Keep time reserved for rest and family.':'Next step: confirm one deadline or report an obstacle if the plan has changed.'
  ].join('\n');
}
export async function focusCommand(args:string,{db,lease}:ExecutiveContext){
  if(args==='on'||args==='off')return mutation('Focus guardian '+args+'.',db.prepare('INSERT OR REPLACE INTO focus_settings(owner,enabled) VALUES(?,?)').bind(lease.owner,Number(args==='on')));
  const missed=/^missed (\d+)$/.exec(args);
  if(missed){
    const now=localClock((await settings(db,lease.owner)).timezone);
    requireInput(await db.prepare('SELECT id FROM commitments WHERE id=? AND owner=? AND (day<? OR (day=? AND finish<=?))').bind(Number(missed[1]),lease.owner,now.day,now.day,now.minute).first(),'Choose one of your past commitments.');
    return mutation('Missed commitment recorded from your report.',db.prepare('UPDATE commitments SET missed=1 WHERE owner=? AND id=?').bind(lease.owner,Number(missed[1])));
  }
  requireInput(!args,'Use /focus on|off or /focus missed ID.');
  return {text:(await focusReport(db,lease.owner))??'Focus guardian is off. Use /focus on to enable recorded-data reviews.'};
}
