import type { Env } from '../config/env.ts';
import { preparePublicQuery } from '../research/query.ts';
import { ProviderError,TemporaryModelError,type AIProvider,type AIRequest } from './types.ts';
import { isRecord } from './http.ts';
import { validatedText } from './validation.ts';

export const WORKERS_MODEL='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const instruction='Answer this standalone public question accurately and concisely. State uncertainty. You have no private context, external tools or verified sources. Do not invent links or claim to take actions.';
// A standalone message can itself contain a private document. A consented
// automatic fallback accepts only complete, recognizable public questions.
// No open-ended subject, owner-provided example, trailing clause or identifier.
const publicTopics=new Set([
  'physics','chemistry','biology','astronomy','geology','mathematics','algebra','geometry','calculus','statistics',
  'gravity','relativity','inertia','friction','momentum','electricity','magnetism','light','sound','thermodynamics',
  'photosynthesis','respiration','evolution','osmosis','diffusion','dna','ecosystems','the water cycle','rainbows',
  'the solar system','black holes','the speed of light','probability','compound interest','opportunity cost',
  'the internet','networking','dns','http','https','tcp','ip','wifi','cloud computing','cloudflare workers',
  'databases','sql','sqlite','indexes','database indexes','caching','apis','programming','algorithms','recursion',
  'python','javascript','typescript','html','css','git','linux','artificial intelligence','machine learning',
  'neural networks','large language models','ai','llms',
]);
function publicTopicQuestion(text:string){
  if(text.length>120||/[^a-zA-Z .!?]/.test(text))return false;
  const plain=text.toLowerCase().replace(/[.!?]$/,'');
  if(/^(?:hi|hello|hey)(?: there)?$/.test(plain))return true;
  const topic=/^(?:please )?(?:explain|define|describe|what is|what are|how does|how do) (?:basic |a |an )?([a-z ]+?)(?: work| in simple terms)?$/.exec(plain)?.[1];
  return !!topic&&publicTopics.has(topic);
}
export function publicEnvelope(request:AIRequest):AIRequest|undefined {
  if(!request.publicQuestion||request.purpose||request.complexity==='consequential'||request.attachedRecords||
    request.messages.length!==1||request.messages[0].role!=='user'||request.messages[0].text!==request.publicQuestion)return;
  if(!publicTopicQuestion(request.publicQuestion))return;
  try{
    const question=preparePublicQuery(request.publicQuestion);
    return {system:instruction,messages:[{role:'user',text:question}],maxOutputTokens:Math.min(800,request.maxOutputTokens??800),
      onValidation:request.onValidation,onIncomplete:request.onIncomplete};
  }catch{return;}
}
export function neuronReservation(request:AIRequest){
  const bytes=new TextEncoder().encode(request.system+request.messages[0].text).length+128;
  return Math.ceil(bytes*0.026668+(request.maxOutputTokens??800)*0.204805);
}
export function workersProvider(ai:NonNullable<Env['AI']>,deadline:number):AIProvider{
  return {async generateResponse(request){
    const ms=Math.min(10000,deadline-Date.now());
    if(ms<1)throw new ProviderError('Execution deadline reached.');
    const controller=new AbortController();
    let timer:ReturnType<typeof setTimeout>|undefined;
    try{
      const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{
        controller.abort();reject(new TemporaryModelError('Workers AI timed out. Try again later.',30,false));
      },ms);});
      const data=await Promise.race([timeout,ai.run(WORKERS_MODEL,{
        messages:[{role:'system',content:request.system},...request.messages.map(m=>({role:m.role,content:m.text}))],
        max_tokens:request.maxOutputTokens,stream:false
      },{signal:controller.signal})]);
      if(isRecord(data)&&isRecord(data.usage))request.onUsage?.(data.usage.prompt_tokens,data.usage.completion_tokens);
      if(!isRecord(data)||typeof data.response!=='string'||!data.response.trim()||data.response.length>12000)
        throw new ProviderError('Workers AI returned no usable answer.');
      if(data.finish_reason!==undefined&&!['stop','length'].includes(String(data.finish_reason))||Array.isArray(data.tool_calls)&&data.tool_calls.length)throw new ProviderError('Workers AI returned an unsupported completion.');
      const text=validatedText(data.response.trim(),request);
      if(data.finish_reason==='length'||(isRecord(data.usage)&&Number(data.usage.completion_tokens)>=request.maxOutputTokens!)){
        request.onIncomplete?.();return text+'\n\n[Generation shortened at the model output limit.]';
      }
      return text;
    }catch(error){
      if(error instanceof ProviderError)throw error;
      const status=isRecord(error)?Number(error.httpStatusCode??error.status):0;
      if(status===429)throw new TemporaryModelError('Workers AI reached its usage limit.',300,false);
      if([408,502,503,504].includes(status)||controller.signal.aborted)throw new TemporaryModelError('Workers AI is temporarily unavailable.',30,false);
      throw new ProviderError('Workers AI returned no usable response. Check provider status.');
    }finally{clearTimeout(timer);}
  }};
}
