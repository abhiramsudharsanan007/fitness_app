// ─────────────────────────────────────────────
//  AI provider layer — the ONLY place that talks to LLM APIs.
//  Keys live in backend/.env and never reach the browser/app.
//
//  Primary:  Google Gemini (default: Flash-Lite — cheapest, highest free quota)
//  Fallback: Groq (free tier, text only) — used when Gemini is rate-limited/down,
//            only if GROQ_API_KEY is set.
// ─────────────────────────────────────────────

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
const TIMEOUT_MS = 30_000;

class AIError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini({ prompt, imageB64, imageMime, temperature, maxTokens, json }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("GEMINI_API_KEY is not set", 500);

  const parts = [{ text: prompt }];
  if (imageB64) parts.push({ inline_data: { mime_type: imageMime || "image/jpeg", data: imageB64 } });

  const generationConfig = { temperature, maxOutputTokens: maxTokens };
  if (json) generationConfig.responseMimeType = "application/json";
  // "Thinking" silently burns output tokens. Our tasks are short and structured,
  // so keep it at the minimum. (2.5 models use a budget; 3.x models use a level.)
  if (GEMINI_MODEL.includes("2.5")) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  else if (/gemini-3/.test(GEMINI_MODEL)) generationConfig.thinkingConfig = { thinkingLevel: "minimal" };

  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts }], generationConfig }),
    },
  );

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new AIError(body?.error?.message || `Gemini HTTP ${res.status}`, res.status);
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ?? "";
  if (!text) throw new AIError("Gemini returned an empty response");
  return text;
}

async function callGroq({ prompt, temperature, maxTokens, json }) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AIError("GROQ_API_KEY is not set", 500);

  const res = await fetchWithTimeout("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new AIError(body?.error?.message || `Groq HTTP ${res.status}`, res.status);
  }
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content ?? "";
  if (!text) throw new AIError("Groq returned an empty response");
  return text;
}

const shouldFallBack = (err) => err.status === 429 || err.status >= 500 || err.name === "AbortError";

/**
 * Generate text. Images always go to Gemini (vision); text falls back to Groq
 * when Gemini is rate-limited or unavailable.
 */
async function generate({
  prompt,
  imageB64 = null,
  imageMime = "image/jpeg",
  temperature = 0.6,
  maxTokens = 512,
  json = false,
}) {
  const args = { prompt, imageB64, imageMime, temperature, maxTokens, json };
  try {
    return await callGemini(args);
  } catch (err) {
    if (!imageB64 && process.env.GROQ_API_KEY && shouldFallBack(err)) {
      console.warn(`Gemini unavailable (${err.message}) — falling back to Groq`);
      return callGroq(args);
    }
    throw err;
  }
}

/** Pull the first JSON object out of a model response (tolerates ``` fences). */
function parseJson(text) {
  const cleaned = text.replace(/```json|```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new AIError("AI did not return JSON");
  return JSON.parse(cleaned.slice(start, end + 1));
}

module.exports = { generate, parseJson, AIError, GEMINI_MODEL };
