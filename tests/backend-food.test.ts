// The meal routes with sign-in and Gemini faked: big meals, a busy AI, and the cache.
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

process.env.GEMINI_API_KEY = "test";
process.env.GROQ_API_KEY = "";
process.env.AI_RETRY_MS = "1";
const require = createRequire(import.meta.url);
/* eslint-disable @typescript-eslint/no-require-imports */
const auth = require("../backend/lib/auth.js");
auth.authenticateToken = (req: { user: object }, _res: object, next: () => void) => {
  req.user = { userId: "test" };
  next();
};
const express = require("../backend/node_modules/express");
const app = express().use(express.json()).use("/api", require("../backend/routes/food.js"));

let server: ReturnType<typeof app.listen>;
let url = "";
const realFetch = globalThis.fetch;
beforeAll(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/food/parse`;
});
afterAll(() => server.close());
afterEach(() => vi.unstubAllGlobals());

/** Gemini answering with these statuses in turn; returns the requests it got. */
function gemini(...statuses: number[]) {
  const asked: { generationConfig: { maxOutputTokens: number } }[] = [];
  vi.stubGlobal("fetch", async (_u: string, init: { body: string }) => {
    const status = statuses[Math.min(asked.length, statuses.length - 1)];
    asked.push(JSON.parse(init.body));
    const meal = JSON.stringify({ name: "Idli", meal: "breakfast", items: [{ name: "Idli", qty: "2", kcal: 80 }] });
    return new Response(JSON.stringify(status === 200 ? { candidates: [{ content: { parts: [{ text: meal }] } }] } : { error: { message: "high demand" } }), { status });
  });
  return asked;
}
const parse = (description: string, hour = 8) =>
  realFetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ description, hour }) }).then(async (r) => ({ status: r.status, body: await r.json() }));

it("leaves room for a meal of 20 foods", async () => {
  const asked = gemini(200);
  expect((await parse("thali")).status).toBe(200);
  expect(asked[0].generationConfig.maxOutputTokens).toBeGreaterThanOrEqual(20 * 80);
});

it("asks a busy AI once more", async () => {
  const asked = gemini(503, 200);
  expect((await parse("dosa")).status).toBe(200);
  expect(asked).toHaveLength(2);
});

it("says the AI is busy, not that the meal can't be read", async () => {
  const asked = gemini(503);
  const r = await parse("vada");
  expect(r).toEqual({ status: 503, body: { error: "AI is busy right now. Try again in a minute." } });
  expect(asked).toHaveLength(2);
});

it("remembers a meal for the same hour only, so 2 idli at night isn't breakfast", async () => {
  const asked = gemini(200);
  await parse("2 idli", 8);
  await parse("2 idli", 8);
  expect(asked).toHaveLength(1);
  await parse("2 idli", 21);
  expect(asked).toHaveLength(2);
});
