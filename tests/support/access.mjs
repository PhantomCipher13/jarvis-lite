// Ephemeral signing keys for isolated tests only. No fixture path in the Worker.
import {generateKeyPair,exportJWK,SignJWT} from 'jose';

export async function fixtureAccess(){
  const {privateKey,publicKey}=await generateKeyPair('RS256');
  const jwk={...await exportJWK(publicKey),kid:'local',alg:'RS256',use:'sig'};
  const settings={WEB_ENABLED:'1',WEB_ORIGIN:'https://jarvis.test',WEB_OWNER_ID:'51',
    ACCESS_TEAM:'jarvis-fixture',ACCESS_AUD:'local-test-app',ACCESS_EMAIL:'owner@example.invalid',ACCESS_SUB:'local-owner'};
  const issuer='https://'+settings.ACCESS_TEAM+'.cloudflareaccess.com';
  const sign=(changes={})=>{
    const now=Math.floor(Date.now()/1000);
    return new SignJWT({iss:issuer,sub:settings.ACCESS_SUB,aud:[settings.ACCESS_AUD],type:'app',
      email:settings.ACCESS_EMAIL,iat:now,nbf:now,exp:now+1800,...changes})
      .setProtectedHeader({alg:'RS256',kid:jwk.kid}).sign(privateKey);
  };
  return {settings,sign,certURL:issuer+'/cdn-cgi/access/certs',keys:{keys:[jwk]}};
}
export const requestId=()=>Date.now()+'.'+crypto.randomUUID();
