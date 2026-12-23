import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import { owners, type Env } from '../config/env.ts';

// Cache public signing keys only. Never cache an identity, assertion or authorization.
let cached: { issuer:string; transport:typeof fetch; keys:ReturnType<typeof createRemoteJWKSet> } | undefined;
function signingKeys(issuer:string, transport:typeof fetch) {
  if(cached?.issuer===issuer && cached.transport===transport)return cached.keys;
  const keys=createRemoteJWKSet(new URL(issuer+'/cdn-cgi/access/certs'),{
    timeoutDuration:4000,cacheMaxAge:300_000,cooldownDuration:30_000,
    // Worker fetch accepts manual redirects. jose requires a 200 JWK set.
    [customFetch]:(url,options)=>transport(url,{...options,redirect:'manual'})
  });
  cached={issuer,transport,keys};
  return keys;
}

export async function authenticateWeb(request:Request,env:Env,transport:typeof fetch):Promise<string|null>{
  const {ACCESS_TEAM:team,ACCESS_AUD:audience,ACCESS_EMAIL:email,ACCESS_SUB:subject,WEB_OWNER_ID:owner}=env;
  const url=new URL(request.url);
  if(env.WEB_ENABLED!=='1'||url.protocol!=='https:'||url.origin!==env.WEB_ORIGIN||
    !team||!/^[a-z0-9][a-z0-9-]{0,62}$/.test(team)||!audience?.trim()||!subject?.trim()||
    !email?.includes('@')||!owner||!env.TELEGRAM_OWNER_IDS)return null;
  const token=request.headers.get('cf-access-jwt-assertion');
  if(!token||token.length>8192||token.includes(','))return null;
  const issuer='https://'+team+'.cloudflareaccess.com';
  try{
    if(!owners(env.TELEGRAM_OWNER_IDS).has(owner))return null;
    const {payload}=await jwtVerify(token,signingKeys(issuer,transport),{
      algorithms:['RS256'],issuer,audience,subject,maxTokenAge:3600,
      requiredClaims:['exp','iat','nbf','email','type']
    });
    if(payload.type!=='app'||typeof payload.email!=='string'||payload.email.toLowerCase()!==email.toLowerCase()||
      !payload.exp||!payload.iat||payload.exp-payload.iat>3600)return null;
    return owner;
  }catch{return null}
}
