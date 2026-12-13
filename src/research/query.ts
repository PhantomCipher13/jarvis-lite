import { looksLikeCredential, looksSensitive } from "../security/input.ts";
import { ProviderError } from "../providers/types.ts";
import { wantsOfficial } from './publishers.ts';

const privateDetails = /\b(?:my|mine|our|ours|we|i|me|client of|internal[- ]only|confidential|personal details?|private (?:repo(?:sitory)?|project|client|contract|data)|contact (?:details|number)|phone number|home address|billing address|passport|social security)\b/i;
const personalIdentifier = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:^|[\s(])\+?\d[\d ()-]{8,}\d(?:\b|$)|(?:[a-z]:\\|\/(?:Users|home)\/)|\b\d{1,5}\s+[\w -]{1,35}\s(?:street|road|avenue|lane|drive|blvd)\b/i;
const publicSubjects = /\b(?:Cloudflare(?: Workers| D1| Pages| R2)?|Gemini(?: API)?|Google AI Studio|GitHub(?: Actions)?|Vercel|Netlify|Supabase|Telegram(?: Bot API)?|Tavily|AWS Lambda|Azure Functions|PostgreSQL|SQLite|Python|TypeScript|React|Next\.js)\b/gi;
const publicFacets = /\b(?:free tier|costs?|pricing|quotas?|rate limits?|limits?|eligibility|documentation|release dates?|supported versions?|licen[sc]e|features?)\b/gi;
const privateQueryHint = "Please send /research followed by only the public topic or publisher. Leave out personal details, credentials and private links.";

/** Only the current question enters this function. Callers must never append records, history or journal entries. */
export function preparePublicQuery(input: string, natural = false): string {
  const text = input.trim();
  if (!text || text.length > 400) throw new ProviderError("Use a research query of 1 to 400 characters.");
  if (looksSensitive(text) || personalIdentifier.test(text)) throw new ProviderError(privateQueryHint);
  // Remove a conversational request prefix while preserving the public subject and any site filter.
  let query = natural ? text
    .replace(/^(?:(?:could|can|would) you\s+)?(?:please\s+)?(?:research|look up|find out|check|search(?: the web)?(?: for)?)\s+/i, "")
    .replace(/^(?:for me\s+|whether\s+)/i, "").trim() : text;
  if (natural) {
    // An explicit separator can isolate a standalone public question from a personal aside.
    // Reject the whole request when private details remain inside the proposed search terms.
    const afterPrivatePreface = /^(?:i\b|my\b|our\b|we\b)[^?!\n]{1,220}?[.!;]\s+(?:please\s+)?(?:research|look up|find out|check|search for)\s+(.+)$/i.exec(query);
    query = (afterPrivatePreface?.[1] ?? query)
      .replace(/(?:\s+for (?:me|my\b.*|our\b.*)|[,;]\s*(?:i\b|my\b|our\b|we\b).*|\s+(?:given|considering|based on) (?:my|our)\b.*)[.!?]?$/i, "")
      .trim();
    if (privateDetails.test(text)) {
      // Mixed messages can include unlabelled names or business identifiers. Reconstruct
      // only an identifiable public product + facet; never send the leftover free text.
      if (privateDetails.test(query)) throw new ProviderError(privateQueryHint);
      const subjects = [...new Set(query.match(publicSubjects) ?? [])];
      const facets = [...new Set(query.match(publicFacets) ?? [])];
      if (!subjects.length || !facets.length) throw new ProviderError(privateQueryHint);
      query = [...subjects, ...facets, ...(wantsOfficial(text)?['official documentation']:[])].join(" ");
    }
  }
  if (!query || looksLikeCredential(query) || privateDetails.test(query) || personalIdentifier.test(query)
      || /[\n\r\u0000-\u001f]|https?:\/\/\S*[?#@]|(?:^|\s)@[a-z0-9_]+/i.test(query)) {
    throw new ProviderError(privateQueryHint);
  }
  return query;
}
