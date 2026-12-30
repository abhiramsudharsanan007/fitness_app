// Food: estimate a meal with AI (text and/or photo), look up a barcode, and
// search foods without AI (USDA + Open Food Facts).
const crypto = require('crypto');
const express = require('express');

const ai = require('../lib/ai');
const { authenticateToken } = require('../lib/auth');
const { makeCache } = require('../lib/cache');
const { aiLimit } = require('../lib/limits');
const { foodFixPrompt, foodParsePrompt } = require('../lib/prompts');
const { foodFix, foodParse, validate } = require('../lib/schemas');
const { aiFailure } = require('./errors');

const router = express.Router();
const foodCache = makeCache(300);
const barcodeCache = makeCache(500);

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const num = (v) => Math.max(0, Math.round(Number(v) || 0));

/** The AI's items, cleaned, with totals that always add up. null when it found no food. */
function readMeal(p, fallbackName) {
  const items = (Array.isArray(p.items) ? p.items : [])
    .filter((i) => i && typeof i === 'object')
    .slice(0, 20)
    .map((i) => ({
      name: String(i.name || 'Item').slice(0, 50),
      qty: String(i.qty || '').slice(0, 40),
      kcal: num(i.kcal), protein: num(i.protein), carbs: num(i.carbs), fat: num(i.fat), fiber: num(i.fiber),
    }));
  if (items.length === 0) return null;
  const sum = (k) => items.reduce((a, i) => a + i[k], 0);
  return {
    name: String(p.name || fallbackName || 'Meal').slice(0, 60),
    meal: MEALS.includes(p.meal) ? p.meal : 'snack',
    items,
    kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), fiber: sum('fiber'),
  };
}

// Room for the most items readMeal keeps (20, at about 80 tokens each): a cut-off
// answer can't be read at all. Small meals still only use what they need.
const MEAL_TOKENS = 2000;

// The same description or photo at the same hour is answered from the cache, without
// using the AI limit. The hour matters: "2 idli" is breakfast at 8 and dinner at 21.
const fromCache = (req, res, next) => {
  const { description, image } = req.body;
  const hour = (req.body.hour ??= new Date().getHours());
  req.cacheKey = crypto.createHash('sha256').update(`${hour}|${description}|${image?.data ?? ''}`).digest('hex');
  const hit = foodCache.get(req.cacheKey);
  if (hit) return res.json(hit);
  next();
};

// Parse a meal into per-item calories and macros. Stateless: the app stores the result.
router.post('/food/parse', authenticateToken, validate(foodParse), fromCache, aiLimit('food'), async (req, res) => {
  const { description, image, hour } = req.body;
  try {
    const p = ai.parseJson(
      await ai.generate({
        prompt: foodParsePrompt({ description, hasImage: Boolean(image), hour }),
        imageB64: image?.data ?? null,
        imageMime: image?.mime,
        temperature: 0.2,
        maxTokens: MEAL_TOKENS,
        json: true,
        lowRes: true,
      }),
    );
    const result = readMeal(p, description);
    if (!result) {
      return res.status(422).json({ error: image ? "Couldn't find any food in that photo. Try a clearer, closer shot." : "Couldn't read that meal. Try listing the items and amounts." });
    }
    foodCache.set(req.cacheKey, result);
    res.json(result);
  } catch (err) {
    aiFailure(res, err, "Couldn't read that meal. Try listing the items and amounts.");
  }
});

// "It was paneer, not chicken": the estimate again with that corrected. Counts as a meal estimate.
router.post('/food/fix', authenticateToken, validate(foodFix), aiLimit('food'), async (req, res) => {
  const { correction, name, meal, items } = req.body;
  const failed = "Couldn't apply that. Try saying it another way, or edit the numbers.";
  try {
    const p = ai.parseJson(
      await ai.generate({ prompt: foodFixPrompt({ correction, name, meal, items }), temperature: 0.1, maxTokens: MEAL_TOKENS, json: true }),
    );
    const result = readMeal(p, name);
    if (!result) return res.status(422).json({ error: failed });
    // The meal type was the user's choice; a correction to the food doesn't move it.
    res.json({ ...result, meal });
  } catch (err) {
    aiFailure(res, err, failed);
  }
});

// Packaged food by barcode, from Open Food Facts (free, open data, no key).
// Values come back per 100 g/ml plus the label's serving size when known.
// Open Food Facts asks apps to identify themselves; a generic name is enough.
const OFF_HEADERS = { 'User-Agent': 'FitnessHub/1.0 (personal project)' };

/** One product by barcode, cached. Returns { status, body }. */
async function offProduct(code) {
  const hit = barcodeCache.get(code);
  if (hit) return hit;
  const fields = 'product_name,product_name_en,brands,quantity,serving_size,serving_quantity,nutriments,image_front_small_url';
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${fields}`, {
    headers: OFF_HEADERS,
    signal: AbortSignal.timeout(10_000),
  });
  // An outage isn't the same as "not found": let the caller say "try again".
  if (!r.ok && r.status !== 404) throw new Error(`OFF ${r.status}`);
  const data = await r.json().catch(() => ({}));
  if (data.status !== 1 || !data.product) {
    const out = { status: 404, body: { error: "That barcode isn't in Open Food Facts yet. Search for it by name or describe it instead." } };
    barcodeCache.set(code, out);
    return out;
  }
  const p = data.product;
  const n = p.nutriments || {};
  const v = (k) => {
    const x = Number(n[k]);
    return Number.isFinite(x) && x >= 0 ? Math.round(x * 10) / 10 : 0;
  };
  const kcal100 = v('energy-kcal_100g') || Math.round(v('energy_100g') / 4.184);
  const body = {
    code,
    name: String(p.product_name_en || p.product_name || 'Packaged food').slice(0, 60),
    brand: String(p.brands || '').split(',')[0].trim().slice(0, 40),
    quantity: String(p.quantity || '').slice(0, 30),
    servingSize: String(p.serving_size || '').slice(0, 30),
    servingGrams: Number(p.serving_quantity) > 0 ? Number(p.serving_quantity) : null,
    image: typeof p.image_front_small_url === 'string' ? p.image_front_small_url : null,
    per100: { kcal: kcal100, protein: v('proteins_100g'), carbs: v('carbohydrates_100g'), fat: v('fat_100g'), fiber: v('fiber_100g') },
  };
  const out = { status: 200, body };
  barcodeCache.set(code, out);
  return out;
}

router.get('/food/barcode/:code', authenticateToken, async (req, res) => {
  const code = String(req.params.code || '').replace(/\D/g, '');
  if (code.length < 6 || code.length > 14) return res.status(400).json({ error: 'Enter the 8 to 13 digit number under the barcode.' });
  try {
    const { status, body } = await offProduct(code);
    res.status(status).json(body);
  } catch (err) {
    console.error('Barcode lookup error:', err.message);
    res.status(502).json({ error: "Couldn't reach Open Food Facts. Try again in a moment." });
  }
});

// Food search without AI: USDA FoodData Central for generic foods (free key,
// DEMO_KEY works for light use) and Open Food Facts for branded products.
// Both return values per 100 g, so the app scales them to the portion.
const searchCache = makeCache(300);
const r1 = (x) => (Number.isFinite(Number(x)) && Number(x) >= 0 ? Math.round(Number(x) * 10) / 10 : 0);

async function searchUsda(q) {
  const key = process.env.USDA_API_KEY || 'DEMO_KEY';
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(q)}&pageSize=8&dataType=Foundation,SR%20Legacy`;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`USDA ${r.status}`);
  const data = await r.json();
  return (data.foods || []).map((f) => {
    const n = (num) => r1((f.foodNutrients || []).find((x) => String(x.nutrientNumber) === num)?.value);
    // Energy is 208 (kcal); Foundation foods sometimes only carry 957/958 (Atwater).
    const kcal = n('208') || n('958') || n('957');
    return {
      id: `usda-${f.fdcId}`,
      source: 'usda',
      name: String(f.description || '').replace(/\s+/g, ' ').slice(0, 70),
      brand: '',
      quantity: '',
      servingSize: '',
      servingGrams: null,
      image: null,
      per100: { kcal, protein: n('203'), carbs: n('205'), fat: n('204'), fiber: n('291') },
    };
  }).filter((f) => f.name && f.per100.kcal > 0);
}

// Open Food Facts' search service finds matching products; it doesn't return
// nutrition, so the top few are then read with the (cached) product lookup.
async function searchOff(q) {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=10&fields=code,product_name`;
  const r = await fetch(url, { headers: OFF_HEADERS, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`OFF ${r.status}`);
  const data = await r.json();
  const codes = [...new Set((data.hits || []).map((h) => String(h.code || '')).filter((c) => /^\d{6,14}$/.test(c)))].slice(0, 6);
  const found = await Promise.allSettled(codes.map((c) => offProduct(c)));
  return found
    .filter((f) => f.status === 'fulfilled' && f.value.status === 200)
    .map((f) => ({ id: `off-${f.value.body.code}`, source: 'off', ...f.value.body }))
    .filter((f) => f.name && f.per100.kcal > 0);
}

router.get('/food/search', authenticateToken, async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 60);
  if (q.length < 2) return res.status(400).json({ error: 'Type at least 2 letters.' });
  const hit = searchCache.get(q);
  if (hit) return res.json(hit);
  // Ask both at once; one being slow or down shouldn't block the other.
  const [usda, off] = await Promise.allSettled([searchUsda(q), searchOff(q)]);
  if (usda.status === 'rejected') console.error('USDA search:', usda.reason.message);
  if (off.status === 'rejected') console.error('OFF search:', off.reason.message);
  // Closest names first: starts with the search, then has it as a word, then the rest.
  const words = q.split(/\s+/).map((w) => w.replace(/s$/, '')).filter(Boolean);
  const score = (name) => {
    const n = name.toLowerCase();
    let s = n.startsWith(words[0]) ? 4 : 0;
    for (const w of words) if (new RegExp(`\\b${w.replace(/[^a-z0-9]/g, '')}`).test(n)) s += 2;
    return s - n.length / 100; // shorter, plainer names win ties
  };
  const results = [...(usda.value || []), ...(off.value || [])]
    .map((r, i) => ({ r, s: score(r.name), i }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.r);
  const body = { results, partial: usda.status === 'rejected' || off.status === 'rejected' };
  if (results.length || !body.partial) searchCache.set(q, body);
  res.json(body);
});

module.exports = router;
