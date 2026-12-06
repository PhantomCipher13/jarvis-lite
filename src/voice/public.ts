import { preparePublicQuery } from '../research/query.ts';
import { looksSensitive } from '../security/input.ts';
import type { AIProvider } from '../providers/types.ts';

// Explicit one-off consent for a public spoken answer. Only this utterance is
// available to Gemini. No memory, calendar, tool, or conversation is attached.
export async function publicAnswer(question:string,ai:AIProvider|undefined){
  try{
    const input=preparePublicQuery(question);
    if(!ai)return {text:'Public voice inference is unavailable. Deterministic requests still work.'};
    let incomplete=false;
    const text=await ai.generateResponse({system:'Answer this standalone public question in one short English sentence, using a calm professional tone. Give technical detail in writing when necessary. You have no tools or private context.',
      messages:[{role:'user',text:input}],maxOutputTokens:120,onIncomplete:()=>{incomplete=true;}});
    // Keep URLs, code, identifiers and numeric or multi-line instructions written.
    const speak=!incomplete&&text.length<=240&&!looksSensitive(text)&&/^[A-Za-z][A-Za-z ,.!?'’–-]+$/.test(text);
    return {text,spoken:speak?text:undefined};
  }catch{return {text:'Public spoken answer unavailable. Send a short public question or use ordinary text.'};}
}
