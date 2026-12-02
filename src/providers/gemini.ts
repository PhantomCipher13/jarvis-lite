import { isRecord, postJson } from "./http.ts";
import { ProviderError, type AIProvider, type AIRequest } from "./types.ts";

// Chat has no retrieval evidence. Withhold link-bearing answers instead of publishing model-supplied citations.
function containsWebLink(text: string): boolean {
  return /\b(?:[a-z][\w+.-]*:\/\/|www\.)|(?:^|[\s(<])\/\/[\w.-]+/i.test(text)
    || /\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|edu|gov|io|dev|app|co|ai|in|uk|de|info|xyz|test)(?=[/?#\s.,:;!?)\]]|$)/i.test(text)
    || /\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,63}[/?#][^\s]*/i.test(text)
    || (/\b(?:sources?|verified|citations?|references?|according to)\b/i.test(text)
      && /[\p{L}\d-]+\.[\p{L}]{2,63}\b/u.test(text.replace(/\b(?:node|next|vue|nuxt)\.js\b/gi,'JavaScript runtime')));
}

export class GeminiProvider implements AIProvider {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly fetcher: typeof fetch;

  constructor(apiKey: string, model: string, fetcher: typeof fetch = fetch) {
    this.apiKey = apiKey;
    this.model = model;
    this.fetcher = fetcher;
  }

  async generateResponse(request: AIRequest): Promise<string> {
    if (!this.apiKey || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(this.model)) {
      throw new ProviderError("Configure the Gemini key and model to enable chat.");
    }
    const data = await postJson(this.fetcher, {
      service: "Gemini",
      endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`,
      headers: { "x-goog-api-key": this.apiKey },
      timeoutMs: 12_000,
      body: {
        store: false,
        systemInstruction: { parts: [{ text: request.system }] },
        contents: request.messages.map(({ role, text }) => ({
          role: role === "assistant" ? "model" : "user",
          parts: [{ text }],
        })),
        generationConfig: { maxOutputTokens: request.maxOutputTokens ?? 1200 },
      },
    });
    const candidate = isRecord(data) && Array.isArray(data.candidates) ? data.candidates[0] : null;
    if (!isRecord(candidate) || !["STOP", "MAX_TOKENS"].includes(String(candidate.finishReason))) {
      throw new ProviderError("Gemini could not provide a complete answer. Try a narrower or rephrased question.");
    }
    // Withhold matched material when attribution would be needed. Plain chat is ungrounded.
    const attribution = candidate.citationMetadata;
    if (isRecord(attribution) && Array.isArray(attribution.citationSources) && attribution.citationSources.length) {
      throw new ProviderError("Gemini returned source-matched material. Try /research for cited sources.");
    }
    const parts = isRecord(candidate.content) ? candidate.content.parts : null;
    let text = Array.isArray(parts)
      ? parts.filter(isRecord).filter(part => !part.thought && typeof part.text === "string")
          .map(part => part.text).join("").trim()
      : "";
    if (!text) throw new ProviderError("Gemini returned no answer text. Try a shorter question.");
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
    const shortened = candidate.finishReason === "MAX_TOKENS";
    if (shortened) request.onIncomplete?.();
    return shortened ? text + "\n\n[Generation shortened at the model output limit.]" : text;
  }
}
