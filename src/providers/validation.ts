import { ProviderError, type AIRequest } from "./types.ts";

// Chat has no retrieval evidence. Withhold link-bearing answers instead of publishing model-supplied citations.
function containsWebLink(text: string): boolean {
  return /\b(?:[a-z][\w+.-]*:\/\/|www\.)|(?:^|[\s(<])\/\/[\w.-]+/i.test(text)
    || /\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|edu|gov|io|dev|app|co|ai|in|uk|de|info|xyz|test)(?=[/?#\s.,:;!?)\]]|$)/i.test(text)
    || /\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,63}[/?#][^\s]*/i.test(text)
    || (/\b(?:sources?|verified|citations?|references?|according to)\b/i.test(text)
      && /[\p{L}\d-]+\.[\p{L}]{2,63}\b/u.test(text.replace(/\b(?:node|next|vue|nuxt)\.js\b/gi,'JavaScript runtime')));
}

function unsupportedVerification(text:string) {
  const plain=text.replace(/[*_]/g,'').replace(/\s+/g,' ');
  const score=/\bconfidence(?: (?:score|level))? *[:=(–-]? *\d+(?:\.\d+)? *(?:\/ *\d+\b|out of \d+\b|%)/i;
  const reversed=/\b(?:\d+ *\/ *\d+|\d+%) confidence\b(?! (?:interval|level|bound))/i;
  const official=/\b(?:officially verified|official verification *[:–-] *(?:yes|complete|confirmed)|verified (?:against|using|from|with) (?:the )?(?:current |latest )?official|(?:I|we) (?:checked|verified|consulted|reviewed) (?:the )?(?:current |latest )?official|according to (?:the )?(?:current |latest )?official (?:docs?|documentation|sources?))\b/i;
  return score.test(plain) || reversed.test(plain) || official.test(plain);
}

export function validatedText(text:string,request:AIRequest){
    if ((!request.purpose || request.purpose==='review') && unsupportedVerification(text)) {
      request.onValidation?.('withheld unsupported verification');
      throw new ProviderError('This model answer claimed verification or scored its own confidence without retrieved evidence. Use /research with the public topic for cited findings.');
    }
    if (!request.purpose && containsWebLink(text)) {
      const lines=text.split('\n');
      const remaining=lines.filter(line=>!/^\s*(?:optional link|further reading)\s*:\s*https?:\/\/[^\s]+\s*$/i.test(line)).join('\n').trim();
      if(remaining && remaining!==text && !containsWebLink(remaining) && !/\[\d+\]|\b(?:sources?|citations?|references?|according to)\b/i.test(remaining)){
        text=remaining+'\n\n[Optional unverified link omitted.]';
        request.onValidation?.('removed optional link');
      }
    }
    if (containsWebLink(text)) {
      request.onValidation?.('withheld link');
      throw new ProviderError("This answer included an unverified link. Use /research with the topic to retrieve cited sources.");
    }
  return text;
}
