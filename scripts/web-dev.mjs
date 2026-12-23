// Local disposable fixture. Never import this module from the production Worker.
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createInterface} from 'node:readline/promises';
import {openTestDb} from '../tests/support/sqlite.ts';
import {fixtureAccess} from '../tests/support/access.mjs';
import {handle} from '../src/index.ts';
import {maxBytes,validate} from './lab/wav.mjs';

const common={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer','Permissions-Policy':'microphone=(), camera=(), geolocation=()',
  'Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; media-src blob:"};
const head='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JARVIS local lab</title>';
async function bytes(req,limit){
  const parts=[];let n=0;
  for await(const chunk of req){n+=chunk.length;if(n>limit)return null;parts.push(chunk)}
  return Buffer.concat(parts);
}
export async function startLab(approve){
  const db=openTestDb(),access=await fixtureAccess();
  const env={DB:db.db,TELEGRAM_OWNER_IDS:'51',...access.settings};
  const transport=async url=>{if(String(url)!==access.certURL)throw Error('External traffic disabled');return Response.json(access.keys)};
  let origin,session,awaiting=false;
  const attempts=[];
  const server=createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
    const reply=(code,body='',headers={})=>{res.writeHead(code,{...common,...headers});res.end(body)};
    const html=(body,headers={})=>reply(200,head+body,{'Content-Type':'text/html; charset=utf-8',...headers});
    try{
      const path=req.url,method=req.method;
      if(req.headers.host!==new URL(origin).host||!/^\/(?!\/)/.test(path)||!['POST','GET'].includes(method))return reply(403);
      if(method==='POST'&&(req.headers.origin!==origin||req.headers['sec-fetch-site']!=='same-origin'))return reply(403);
      if(path==='/'&&method==='GET')return html('<h1>JARVIS local lab</h1><p>Disposable synthetic workspace. No external providers.</p><form method="post" action="/session"><button>Request local sign-in</button></form>',{'Referrer-Policy':'same-origin'});
      if(path==='/session'&&method==='POST'){
        if(awaiting||session?.expires>Date.now())return reply(409);
        awaiting=true;
        try{
          if(!await approve())return reply(403);
          session={key:randomUUID(),jwt:await access.sign(),expires:Date.now()+900000};
          return reply(303,'',{Location:'/app','Set-Cookie':'lab='+session.key+'; Max-Age=900; HttpOnly; SameSite=Strict; Path=/'});
        }finally{awaiting=false}
      }
      if(!session||session.expires<=Date.now()||req.headers.cookie?.split(/;\s*/).includes('lab='+session.key)!==true)
        return reply(403,'Signed out. Open the local server root to sign in.');
      if(path==='/cdn-cgi/access/logout'&&req.headers['sec-fetch-site']==='same-origin'){
        session=undefined;return reply(303,'',{Location:'/','Set-Cookie':'lab=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/'});
      }
      if(path==='/lab'&&method==='GET')return html('<link rel="stylesheet" href="/app/ui.css"><main><section><a href="/app">Back to workspace</a><h1>Microphone check</h1><p>Hold to consent to up to eight seconds of capture and local validation on this device. Use synthetic input. No cloud inference. Release to stop.</p><button id="talk" disabled>Hold to talk</button> <button id="clear">Clear</button><p id="result" role="status"></p><audio controls></audio><script src="/lab/voice.js"></script></section></main>',{'Permissions-Policy':'microphone=(self), camera=(), geolocation=()'});
      if(['/lab/capture.js','/lab/voice.js'].includes(path)&&method==='GET')
        return reply(200,await readFile(new URL('.'+path,import.meta.url)),{'Content-Type':'text/javascript'});
      if(path==='/lab/check'&&method==='POST'){
        const key=req.headers['idempotency-key'];
        if(req.headers['content-type']!=='audio/wav'||!key||!/^[a-f0-9-]{36}$/.test(key))return reply(400);
        if(attempts.includes(key))return reply(409);
        if(attempts.length>=5)return reply(429);
        attempts.push(key);
        const b=await bytes(req,maxBytes);if(!b)return reply(413);
        const info=validate(b);b.fill(0);
        return info?reply(200,JSON.stringify(info),{'Content-Type':'application/json'}):reply(400);
      }
      if(!['/app','/app/','/app/ui.js','/app/ui.css'].includes(path)&&!/^\/api\/v1\/[a-z/]+$/.test(path))return reply(404);
      const headers={'cf-access-jwt-assertion':session.jwt};
      for(const k of ['idempotency-key','sec-fetch-site','content-type','content-encoding'])if(req.headers[k])headers[k]=req.headers[k];
      const body=method==='POST'?await bytes(req,16384):undefined;
      if(body===null)return reply(413);
      if(method==='POST')headers.origin=access.settings.WEB_ORIGIN;
      const result=await handle(new Request(access.settings.WEB_ORIGIN+path,{method,body,headers}),env,transport);
      let output=await result.text();
      if((path==='/app'||path==='/app/')&&result.ok)output=output.replace('<aside id="lab">','<aside id="lab"><a href="/lab">Local microphone check</a>');
      reply(result.status,output,Object.fromEntries(result.headers));
    }catch{reply(503)}
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
  return {origin,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));db.close()}};
}

if(import.meta.main){
  const terminal=createInterface({input:process.stdin,output:process.stdout});
  const lab=await startLab(async()=>process.stdin.isTTY&&
    await terminal.question('Did you just request local sign-in? Type yes to allow this disposable session. ')==='yes');
  console.log('Open '+lab.origin+' in a private window. Local synthetic data only. Ctrl+C stops the server.');
  process.once('SIGINT',async()=>{terminal.close();await lab.close()});
}
