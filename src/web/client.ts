// Self-contained reference assets. No templates include private values.
const page=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>JARVIS · Owner workspace</title><link rel="stylesheet" href="/app/ui.css">
<script src="/app/ui.js" defer></script></head>
<body><header><strong>JARVIS</strong><span>Owner workspace</span>
<a href="/cdn-cgi/access/logout">Sign out</a></header>
<main><nav aria-label="Workspace">
<button data-page="chat" aria-pressed="true">Conversation</button>
<button data-page="history">History</button><button data-page="tasks">Tasks</button>
<button data-page="memory">Memory</button><button data-page="goals">Goals</button>
<button data-page="planning">Plan</button><button data-page="capabilities">Capabilities</button>
<button data-page="providers">Providers</button><button data-page="usage">Usage</button>
</nav>
<section>
<h1 id="title">Conversation</h1>
<p id="notice" role="status">Signed in · Each request uses your shared daily allowance.</p>
<div id="feed"></div><div id="records"></div>
<form id="create" hidden><label>New task<input required name="title" maxlength="160"></label>
<label>Minutes<input required name="minutes" type="number" min="1" max="1440" value="30"></label>
<label>Priority<select name="priority"><option>normal</option><option>high</option><option>low</option></select></label>
<button>Add task</button></form>
<form id="ask"><label>Message<textarea required name="text" rows="3" maxlength="3000" placeholder="Calculate 128 divided by 4"></textarea></label>
<button>Send</button><small>Models and searches can use external services. Keep confidential details out of chat.</small></form>
<div id="paging" hidden><button id="prev">Previous</button><button id="next">Next</button></div>
<aside id="lab"></aside>
</section></main></body></html>`;

const style=`
*{box-sizing:border-box}body{margin:0;background:#f5f6f8;color:#172435;font:16px/1.5 system-ui,sans-serif}
header,main{max-width:1080px;margin:auto;padding:24px;display:flex;gap:20px}
header{align-items:center;border-bottom:1px solid #d6dde4}header strong{letter-spacing:.12em}
header a{margin-left:auto;color:#146655}nav{flex:0 0 168px;display:flex;flex-direction:column;gap:5px}
button,input,textarea,select{font:inherit;padding:9px 13px;border:1px solid #bdc8d2;border-radius:8px;background:white;color:inherit}
button{cursor:pointer}button[aria-pressed=true],form button{background:#106250;color:white;border-color:transparent}
button:disabled{opacity:.6;cursor:wait}nav button{text-align:left;border-color:transparent;background:transparent}
section{flex:1;min-width:0}h1{font-size:1.55rem;margin:0}#notice,small{color:#48596a;font-size:.9rem}
article,form{background:white;border:1px solid #d6dde4;border-radius:12px;padding:16px;margin:12px 0;overflow-wrap:anywhere}
article{white-space:pre-wrap}article strong{display:block;color:#146655;margin-bottom:6px}article button{margin:10px 5px 0 0}
label,textarea,input,select,small{display:block;width:100%;margin:6px 0 12px}textarea{resize:vertical}
#lab{margin-top:18px}audio{max-width:100%}
@media(max-width:680px){header,main{padding:14px;gap:10px}main{display:block}nav{flex-direction:row;overflow:auto;margin-bottom:18px}header span{font-size:.8rem}}
`;

const script=String.raw`
'use strict';
const el=id=>document.getElementById(id),pages=[...document.querySelectorAll('[data-page]')];
let view='chat',page=1,busy=false;
const show=text=>{el('notice').textContent=text};
function card(parent,title,body){
  const item=document.createElement('article'),label=document.createElement('strong');
  label.textContent=title;item.append(label,document.createTextNode(body));el(parent).append(item);return item;
}
async function send(route,payload,apply){
  if(busy)return;
  busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);
  show('Working…');
  try{
    const r=await fetch('/api/v1/'+route,{method:'POST',headers:{'Content-Type':'application/json',
      'Idempotency-Key':Date.now()+'.'+crypto.randomUUID()},credentials:'same-origin',redirect:'error',
      signal:AbortSignal.timeout(55000),cache:'no-store',body:JSON.stringify(payload)});
    const data=await r.json();
    if(!r.ok){show(r.status===403?'Sign in again by reloading this page.':r.status===429?'Shared request limit reached. Check later.':
      r.status===400?'Check the fields, allowed commands and device clock.':'Check saved state before retrying.');return}
    show('Up to date');apply(data);
  }catch{show('Request interrupted. Check your session and saved state before retrying.')}
  finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
function render(data){
  const records=el('records');records.replaceChildren();
  if(view==='history'){
    if(!data.messages.length)show(data.enabled?'No retained messages.':'History is off. Manage consent in Telegram.');
    for(const m of data.messages)card('records',m.role==='user'?'You':'JARVIS',m.text);
  }else if(view==='planning'){
    const s=data.settings;card('records',s.timezone,'Buffer · '+s.buffer+' min');
    if(data.plan)card('records',data.plan.day,data.plan.summary);else show('No saved plan.');
  }else if(data.items){
    if(!data.items.length)show('No items on this page.');
    for(const row of data.items){
      if(view==='memory'){card('records','#'+row.id+' · '+row.category,row.text);continue}
      const item=card('records',row.title,row.status+' · '+row.priority+' · '+row.minutes+' min');
      if(row.status==='open'){
        item.append(document.createElement('br'));
        for(const action of ['Complete','Cancel']){
          const b=document.createElement('button');b.textContent=action;
          b.onclick=()=>{if(confirm(action+' task #'+row.id+'?'))send('tasks/'+action.toLowerCase(),{id:row.id},r=>{
            show(r.text);if(r.applied)item.replaceChildren(document.createTextNode(row.title+' · '+r.text));
          })};item.append(b);
        }
      }
    }
  }else card('records','JARVIS',data.text);
}
function openPage(button,number=1){
  if(busy)return;
  view=button.dataset.page;page=number;
  for(const b of pages)b.setAttribute('aria-pressed',String(b===button));
  el('title').textContent=button.textContent;el('records').replaceChildren();
  el('ask').hidden=el('feed').hidden=view!=='chat';el('create').hidden=view!=='tasks';
  const paged=['tasks','memory','goals'].includes(view);
  el('paging').hidden=!paged;el('prev').hidden=page===1;
  if(view==='chat'){show('Signed in · Ready');return}
  send(view,paged?{page}:{},render);
}
for(const b of pages)b.onclick=()=>openPage(b);
for(const [id,offset] of [['prev',-1],['next',1]])el(id).onclick=()=>openPage(pages.find(b=>b.dataset.page===view),page+offset);
el('ask').onsubmit=e=>{
  e.preventDefault();const field=el('ask').elements.namedItem('text'),text=field.value.trim();
  if(!text||busy)return;
  card('feed','You',text);field.value='';
  send('chat',{text},r=>{card('feed','JARVIS',r.text);while(el('feed').childElementCount>12)el('feed').firstElementChild.remove()});
};
el('create').onsubmit=e=>{
  e.preventDefault();const form=el('create'),data=Object.fromEntries(new FormData(form));data.minutes=Number(data.minutes);
  send('tasks/create',data,r=>{show(r.text);if(r.applied){form.reset();card('records',data.title,r.text)}});
};
addEventListener('pagehide',()=>{el('feed').replaceChildren();el('records').replaceChildren();el('ask').reset();el('create').reset()});
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
`;

export function asset(path:string,headers:Record<string,string>) {
  const file=path==='/app'||path==='/app/'?[page,'text/html']:path==='/app/ui.css'?[style,'text/css']:
    path==='/app/ui.js'?[script,'text/javascript']:null;
  if(!file)return new Response(null,{status:404,headers});
  return new Response(file[0],{headers:{...headers,'Content-Type':file[1]+'; charset=UTF-8',
    'Content-Security-Policy':headers['Content-Security-Policy']+"; script-src 'self'; style-src 'self'; connect-src 'self'"}});
}
