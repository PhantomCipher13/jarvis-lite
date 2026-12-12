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
      if(service==='Gemini' && [408,429,432,433,502,503,504].includes(response.status)){
        const quota=[429,432,433].includes(response.status);
        const retry=response.headers.get('Retry-After');
        const delay=retry && /^\d+$/.test(retry)?Number(retry):retry?Math.ceil((Date.parse(retry)-Date.now())/1000):0;
        const seconds=Math.min(86400,Math.max(quota?300:30,Number.isFinite(delay)?delay:0));
        throw new TemporaryModelError(quota?'Gemini reached a rate or usage limit. Check the account quota and try again later.':
          'Gemini is temporarily unavailable (HTTP '+response.status+'). Try again later.',seconds,!quota&&!retry,quota?'rate_limit':'unavailable');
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
    if(service==='Gemini'&&(controller.signal.aborted||error instanceof Error&&['TimeoutError','AbortError'].includes(error.name)))throw new TemporaryModelError('Gemini timed out. Try again later.',30,true,'timeout');
    if (controller.signal.aborted) throw new ProviderError(`${service} timed out. Try again later.`);
    throw new ProviderError(`${service} returned no usable response. Try again later.`);
  } finally {
    clearTimeout(timer);
  }
}
