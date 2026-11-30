import { ProviderError, TemporaryModelError } from "./types.ts";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface JsonPost {
  service: "Gemini" | "Tavily";
  endpoint: string;
  headers: Record<string, string>;
  body: unknown;
  timeoutMs: number;
  maxResponseBytes?: number;
}

export async function postJson(fetcher: typeof fetch, request: JsonPost): Promise<unknown> {
  const { service, timeoutMs } = request;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(request.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...request.headers },
      body: JSON.stringify(request.body),
      signal: controller.signal,
      redirect: "manual",
    });
    if (!response.ok) {
      if (service === "Gemini" && response.status === 503 && !response.headers.has("Retry-After")) {
        throw new TemporaryModelError("Gemini is temporarily unavailable (HTTP 503). Try again later.");
      }
      if ([429, 432, 433].includes(response.status)) {
        throw new ProviderError(`${service} reached a rate or usage limit. Check the account quota and try again later.`);
      }
      if (response.status === 401 || response.status === 403) {
        throw new ProviderError(`${service} denied access. Check the configured key, account and region.`);
      }
      if (service === "Gemini" && [400, 404].includes(response.status)) {
        throw new ProviderError("Gemini rejected the request. Check the configured model and key in AI Studio.");
      }
      throw new ProviderError(`${service} is unavailable (HTTP ${response.status}). Try again later.`);
    }
    if (!request.maxResponseBytes) return await response.json();
    const reader = response.body?.getReader();
    if (!reader) throw new ProviderError(service+' returned an empty response.');
    const decoder = new TextDecoder();
    let size = 0;
    let text = '';
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > request.maxResponseBytes) {
        await reader.cancel();
        throw new ProviderError(service+' result exceeded the evidence size budget. Try a narrower query.');
      }
      text += decoder.decode(part.value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (controller.signal.aborted) throw new ProviderError(`${service} timed out. Try again later.`);
    throw new ProviderError(`${service} returned no usable response. Try again later.`);
  } finally {
    clearTimeout(timer);
  }
}
