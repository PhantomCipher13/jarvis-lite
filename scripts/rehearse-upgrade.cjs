// Synthetic populated upgrade, rollback and resume. All Wrangler calls use --local.
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const src = path.resolve(__dirname, '../migrations');
const stagingRoot = process.env.JARVIS_REHEARSAL_ROOT || path.resolve(__dirname, '../.wrangler/rehearsals');
fs.mkdirSync(stagingRoot, {recursive:true});
const stage = fs.mkdtempSync(path.join(stagingRoot, 'synthetic-d1-'));
const dir = path.join(stage, 'migrations');
fs.mkdirSync(dir);
const cli = path.resolve(path.dirname(require.resolve('wrangler')), '../bin/wrangler.js');
fs.writeFileSync(path.join(stage,'wrangler.json'),JSON.stringify({name:'synthetic-rehearsal',compatibility_date:'2026-01-01',d1_databases:[{binding:'DB',database_name:'synthetic-rehearsal',database_id:'00000000-0000-4000-b000-000000000001',migrations_dir:'migrations'}]}));
function run(args,expectFailure=false){
 const r=cp.spawnSync(process.execPath,[cli,'d1',...args,'--local'],{cwd:stage,env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:path.join(stage,'logs')},encoding:'utf8',timeout:45000});
 if(expectFailure){assert(r.status!==0&&/index memory_profile already exists/i.test(r.stdout+r.stderr),'Expected fixture collision');}else assert.equal(r.status,0,'Local Wrangler operation failed: '+args[0]);return r.stdout;
}
const apply=fail=>run(['migrations','apply','DB'],fail);
const query=sql=>JSON.parse(run(['execute','DB','--json','--command',sql]))[0].results;
const add=n=>{const f=fs.readdirSync(src).find(f=>f.startsWith(n.toString().padStart(4,'0')+'_'));fs.copyFileSync(path.join(src,f),path.join(dir,f));};
for(let n=1;n<=4;n++)add(n);apply();
query("INSERT INTO memories(owner,id,category,text,created_at,updated_at,source,restricted,share_provider,details) VALUES('s',16,'note','OWNER PROFILE: synthetic pottery',1,2,'owner',0,'gemini','{}'),('s',17,'decision','Synthetic journal',1,2,'journal',1,NULL,'{\"choice\":\"small batch\"}')");
query("INSERT INTO owner_settings VALUES('s',1)");
query("INSERT INTO deliveries(owner,update_id,created_at,admitted,state,reply,cursor) VALUES('s',7,1,1,'send','Synthetic delivery',1)");
const snapshot=()=>query('SELECT m.id,m.text,m.details,m.share_provider,m.restricted,o.history_enabled,d.state,d.reply,d.cursor FROM memories m JOIN owner_settings o USING(owner) JOIN deliveries d USING(owner) ORDER BY m.id');
const before=snapshot();add(5);apply();
query("INSERT INTO pending_plans VALUES('s','{\"ids\":[2]}',4000000000)");
query("CREATE INDEX memory_profile ON memories(owner)");
for(let n=6;n<=18;n++)add(n);apply(true);
assert.equal(query('SELECT count(*) n FROM d1_migrations')[0].n,5);
assert.equal(query("SELECT count(*) n FROM pragma_table_info('memories') WHERE name='profile_field'")[0].n,0);
assert.deepEqual(snapshot(),before);
query("DROP INDEX memory_profile");apply();apply();
assert.equal(query('SELECT count(*) n FROM d1_migrations')[0].n,18);assert.deepEqual(snapshot(),before);
assert.deepEqual(query('SELECT payload,format_version,cursor FROM pending_plans JOIN deliveries USING(owner)'),[{payload:'{"ids":[2]}',format_version:0,cursor:1}]);
for(const table of ['voice_preferences','calendar_grants','inference_consent','schedules','notification_settings'])assert.equal(query('SELECT count(*) n FROM '+table)[0].n,0);
// Read the same synthetic D1 file directly for the SQLite integrity pragmas.
const state=path.join(stage,'.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
const databases=fs.readdirSync(state).filter(file=>file.endsWith('.sqlite'));
let checked=0;
for (const file of databases) {
  const db=new (require('node:sqlite').DatabaseSync)(path.join(state,file),{readOnly:true});
  try {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='memories'").get()) continue;
    assert.equal(db.prepare('SELECT count(*) n FROM d1_migrations').get().n,18);
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    checked++;
  } finally { db.close(); }
}
assert.equal(checked,1);
console.log('Isolated Wrangler/D1 verified populated 0004, committed 0005, interrupted 0006 rollback, resume through 0018, preserved rows, continuation and cursor.');
