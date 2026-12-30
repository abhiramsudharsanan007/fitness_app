// ─────────────────────────────────────────────
//  AI provider layer — the ONLY place that talks to LLM APIs.
//  Keys live in backend/.env and never reach the browser/app.
//
//  Primary:  Google Gemini (default: Flash-Lite — cheapest, highest free quota)
//  Fallback: Groq (free tier) — used when Gemini is rate-limited/down, only if
//            GROQ_API_KEY is set. Text uses GROQ_MODEL, photos GROQ_VISION_MODEL.
//
//  Token saving for photos: the app shrinks images before upload, and we ask
//  Gemini for low media resolution, which costs far fewer input tokens than
//  the default for a food photo while still recognising dishes well.
// ─────────────────────────────────────────────

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
const GROQ_VISION_MODEL = process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct";
const TIMEOUT_MS = 30_000;
const RETRY_MS = Number(process.env.AI_RETRY_MS) || 1200;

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

async function callGemini({ prompt, imageB64, imageMime, temperature, maxTokens, json, lowRes }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("GEMINI_API_KEY is not set", 500);

  const parts = [{ text: prompt }];
  if (imageB64) parts.push({ inline_data: { mime_type: imageMime || "image/jpeg", data: imageB64 } });

  const generationConfig = { temperature, maxOutputTokens: maxTokens };
  if (json) generationConfig.responseMimeType = "application/json";
  if (imageB64 && lowRes) generationConfig.mediaResolution = "MEDIA_RESOLUTION_LOW";
  // "Thinking" silently burns output tokens. Our tasks are short and structured,
  // so keep it at the minimum. (2.5 models use a budget; 3.x models use a level.)
  if (GEMINI_MODEL.includes("2.5")) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  else if (/gemini-3/.test(GEMINI_MODEL)) generationConfig.thinkingConfig = { thinkingLevel: "minimal" };

  const ask = () => fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts }], generationConfig }),
    },
  );
  let res = await ask();
  // "High demand" (503) usually passes in a moment: ask once more before giving up.
  if (res.status === 503) {
    await new Promise((r) => setTimeout(r, RETRY_MS));
    res = await ask();
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new AIError(body?.error?.message || `Gemini HTTP ${res.status}`, res.status);
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ?? "";
  if (!text) throw new AIError("Gemini returned an empty response");
  const u = data.usageMetadata;
  if (u && process.env.NODE_ENV !== "production") {
    console.log(`[ai] gemini tokens in=${u.promptTokenCount ?? "?"} out=${u.candidatesTokenCount ?? "?"}${imageB64 ? " (with photo)" : ""}`);
  }
  return text;
}

async function callGroq({ prompt, imageB64, imageMime, temperature, maxTokens, json }) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AIError("GROQ_API_KEY is not set", 500);
  const content = imageB64
    ? [
        { type: "text", text: prompt },
        { type: "image_url", image_url: { url: `data:${imageMime || "image/jpeg"};base64,${imageB64}` } },
      ]
    : prompt;

  const res = await fetchWithTimeout("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: imageB64 ? GROQ_VISION_MODEL : GROQ_MODEL,
      messages: [{ role: "user", content }],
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
 * Generate text (optionally about one image). Falls back to Groq when Gemini
 * is rate-limited or unavailable and a Groq key is configured.
 */
async function generate({
  prompt,
  imageB64 = null,
  imageMime = "image/jpeg",
  temperature = 0.6,
  maxTokens = 512,
  json = false,
  lowRes = true,
}) {
  const args = { prompt, imageB64, imageMime, temperature, maxTokens, json, lowRes };
  try {
    return await callGemini(args);
  } catch (err) {
    if (process.env.GROQ_API_KEY && shouldFallBack(err)) {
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
