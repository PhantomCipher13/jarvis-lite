import assert from "node:assert/strict";
import test from "node:test";
import { GeminiProvider } from "../src/providers/gemini.ts";
import { postJson } from "../src/providers/http.ts";
import { ProviderError, type AIRequest } from "../src/providers/types.ts";
import { TavilyResearchProvider } from "../src/research/provider.ts";

const request: AIRequest = { system: "Explain your assumptions.", messages: [
  { role: "user", text: "Compare A and B." },
  { role: "assistant", text: "What matters?" },
  { role: "user", text: "Time." },
] };

test("Gemini sends only text and system instructions, and returns visible answer parts", async () => {
  const provider = new GeminiProvider("test-only", "gemini-3.5-flash-lite", async (url, init) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
    assert.equal(new Headers(init?.headers).get("x-goog-api-key"), "test-only");
    assert.equal(init?.redirect, "manual");
    assert.equal(init?.method, "POST");
    const body = JSON.parse(String(init?.body));
    assert.deepEqual(body, {
      store: false,
      systemInstruction: { parts: [{ text: request.system }] },
      contents: [
        { role: "user", parts: [{ text: "Compare A and B." }] },
        { role: "model", parts: [{ text: "What matters?" }] },
        { role: "user", parts: [{ text: "Time." }] },
      ],
      generationConfig: { maxOutputTokens: 1200 },
    });
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [
      { text: "private", thought: true }, { text: "A is " }, { text: "faster." },
    ] } }] });
  });
  assert.equal(await provider.generateResponse(request), "A is faster.");
});

test("Gemini withholds blocked, empty, unexpected and attribution-requiring responses", async () => {
  const content = { parts: [{ text: "partial private answer" }] };
  for (const response of [
    { promptFeedback: { blockReason: "SAFETY" } },
    { candidates: [{ finishReason: "SAFETY", content }] },
    { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "hidden", thought: true }] } }] },
    { candidates: [{ finishReason: "STOP", content, citationMetadata: { citationSources: [{ uri: "record" }] } }] },
  ]) {
    const provider = new GeminiProvider("test", "model", async () => Response.json(response));
    await assert.rejects(provider.generateResponse(request), ProviderError);
  }
});

test("Gemini marks capped answers and refuses invalid model configuration before sending", async () => {
  const provider = new GeminiProvider("test", "model", async () => Response.json({
    candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "Answer" }] } }],
  }));
  assert.match(await provider.generateResponse(request), /Answer[\s\S]*shortened/);
  const invalid = new GeminiProvider("test", "bad/model", async () => assert.fail("unexpected network call"));
  await assert.rejects(invalid.generateResponse(request), /Configure/);
});

test("chat withholds unverified links and directs the owner to retrieved sources", async () => {
  for (const link of ["https://unknown.example/source", "www.example.org", "docs.example.com", "//docs.example.org/a", "example.academy/reference", "example.academy"]) {
    const provider = new GeminiProvider("test", "model", async () => Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Verified source: " + link }] } }],
    }));
    await assert.rejects(provider.generateResponse(request), (error: Error) =>
      error instanceof ProviderError && error.message.includes("/research") && !error.message.includes(link));
  }
});

test("provider errors hide upstream text and credentials, and report quota limits", async () => {
  const provider = new GeminiProvider("test-secret", "model", async () => new Response("echoed confidential data", { status: 429 }));
  await assert.rejects(provider.generateResponse(request), (error: Error) =>
    error instanceof ProviderError && /limit/.test(error.message) && !/confidential|test-secret/.test(error.message));
});

test("provider deadline cancels an outstanding request", async () => {
  const pending: typeof fetch = async (_url, init) =>
    new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
  await assert.rejects(postJson(pending, {
    service: "Gemini", endpoint: "https://example.test", body: {}, headers: {}, timeoutMs: 5,
  }), /timed out/);
});

test("provider redirects fail closed and do not expose the destination", async () => {
  let attempts = 0;
  const provider = new GeminiProvider("test-only", "model", async (_url, init) => {
    attempts++;
    assert.equal(init?.redirect, "manual");
    return Response.redirect("https://redirect-target.invalid/sensitive", 307);
  });
  await assert.rejects(provider.generateResponse(request), (error: Error) =>
    error instanceof ProviderError && /307/.test(error.message) && !/redirect-target/.test(error.message));
  assert.equal(attempts, 1);
});

test("research returns only retrieved source records with dated excerpts; no body-supplied links or uncited answer", async () => {
  const results = [
    { title: "Overview", content: "A short overview from unrelated.org.", url: "https://example.org/overview" },
    { title: "Documentation", content: "Current limits. https://unverified.test/generated", url: "https://docs.example.org/limits", published_date: "Tue, 11 Mar 2025 17:00:00 GMT" },
    { title: "Duplicate", content: "a repeat", url: "https://docs.example.org/limits" },
    { title: "Bogus source", content: "unusable", url: "javascript:bogus" },
    { title: "Title only", content: "", url: "https://example.org/empty" },
  ];
  const provider = new TavilyResearchProvider("test-only", async (url, init) => {
    assert.equal(url, "https://api.tavily.com/search");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer test-only");
    assert.deepEqual(JSON.parse(String(init?.body)), {
      query: "D1 quotas", search_depth: "basic", auto_parameters: false, max_results: 5,
      include_published_date: true, include_answer: false, include_raw_content: false,
    });
    return Response.json({ results, answer: "unused unsourced text" });
  });
  const text = await provider.research("D1 quotas");
  assert.match(text, /retrieved \d{4}-\d{2}-\d{2} UTC/);
  assert.match(text, /\[1\] Documentation · source date 2025-03-11 \(estimated\)\n“Current limits\.”\nhttps:\/\/docs\.example\.org\/limits/);
  assert.match(text, /\[2\] Overview/);
  assert.match(text, /unrelated\[\.\]org/);
  assert.doesNotMatch(text, /unverified|unsourced|Duplicate|Bogus|Title only/);
});

test("site-restricted searches filter the response and never request source URLs", async () => {
  const received: string[] = [];
  const provider = new TavilyResearchProvider("test", async (url, init) => {
    received.push(String(url));
    const body = JSON.parse(String(init?.body));
    assert.deepEqual(body.include_domains, ["example.org"]);
    assert.equal(body.query, "limits");
    return Response.json({ results: [
      { url: "https://example.org.attacker.test/a", title: "Impostor", content: "claim" },
      { url: "https://docs.example.org/a", title: "True source", content: "Real excerpt." },
    ] });
  });
  const answer = await provider.research("site:example.org limits");
  assert.match(answer, /True source/);
  assert.doesNotMatch(answer, /Impostor/);
  assert.deepEqual(received, ["https://api.tavily.com/search"]);
});

test("research quotes the query-relevant passage and adjacent qualification from a long result", async () => {
  const preface = "The product overview welcomes developers and explains where to learn more. ".repeat(6);
  const finding = "Requests on the free tier reset daily. Exceptions apply to paused projects.";
  const provider = new TavilyResearchProvider("test", async () => Response.json({ results: [
    { url: "https://docs.example.org/quotas", title: "Quotas", content: preface + finding },
  ] }));
  const answer = await provider.research("free tier requests");
  assert.ok(answer.includes(finding));
  assert.doesNotMatch(answer, /welcomes developers/);
});

test("research handles no sources, malformed results, invalid queries, missing keys and outages honestly", async () => {
  const empty = new TavilyResearchProvider("test", async () => Response.json({ results: [], answer: "fiction" }));
  assert.match(await empty.research("topic"), /no usable sources/);
  const malformed = new TavilyResearchProvider("test", async () => Response.json({ answer: "fiction" }));
  await assert.rejects(malformed.research("topic"), /unreadable/);
  const offline = new TavilyResearchProvider("test", async () => new Response("internal info", { status: 503 }));
  await assert.rejects(offline.research("topic"), /Tavily is unavailable/);
  await assert.rejects(offline.research("x".repeat(401)), /400/);
  const disabled = new TavilyResearchProvider("", async () => assert.fail("unexpected network call"));
  await assert.rejects(disabled.research("topic"), /TAVILY_API_KEY/);
});
