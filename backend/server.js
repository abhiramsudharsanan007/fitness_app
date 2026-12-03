// Load backend/.env no matter which folder the server is started from.
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const ai = require('./lib/ai');
const exercises = require('./lib/exercises');

const IS_PROD = process.env.NODE_ENV === 'production';
if (IS_PROD && !process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET must be set in production.');
  process.exit(1);
}
const JWT_SECRET = process.env.JWT_SECRET || 'dev_only_insecure_secret';
// Offline "mock" auth exists only so the app can be tried locally without MongoDB.
// It is never allowed in production.
const ALLOW_OFFLINE_AUTH = !IS_PROD;

const app = express();
const port = process.env.PORT || 3000;

app.disable('x-powered-by');
// Behind Nginx on the server: trust its X-Forwarded-For so req.ip (used by the
// rate limits) is the visitor's address, not 127.0.0.1.
app.set('trust proxy', 'loopback');

// Basic security headers. The API only returns JSON, so it can be strict.
app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-site',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  });
  if (IS_PROD) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// CORS: which websites may call this API from a browser.
// ALLOWED_ORIGINS="https://myapp.duckdns.org,http://localhost:8081"
// Unset in development: any origin (so a phone on the Wi-Fi can reach it).
// Unset in production: no other origins (the app and API share one domain behind Nginx).
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
app.use(
  cors({
    origin: ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS : !IS_PROD,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }),
);

// Request bodies: small by default; room for one compressed photo (base64)
// only on the two routes that take a picture.
const PHOTO_ROUTES = new Set(['/api/food/parse', '/api/ai/generate']);
const smallJson = express.json({ limit: '100kb' });
const photoJson = express.json({ limit: '8mb' });
app.use((req, res, next) => (PHOTO_ROUTES.has(req.path) ? photoJson : smallJson)(req, res, next));

/** Fixed-window limiter kept in memory (one server process is enough here). */
function rateLimit({ windowMs, max, key = (req) => req.ip, message }) {
  const hits = new Map(); // key -> { window, count }
  setInterval(() => {
    const now = Math.floor(Date.now() / windowMs);
    for (const [k, v] of hits) if (v.window < now) hits.delete(k);
  }, windowMs).unref();
  return (req, res, next) => {
    const k = String(key(req));
    const window = Math.floor(Date.now() / windowMs);
    const h = hits.get(k);
    if (!h || h.window !== window) hits.set(k, { window, count: 1 });
    else if (++h.count > max) {
      res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: message });
    }
    next();
  };
}
// Slows down password guessing: 20 sign-in or sign-up tries per 15 minutes per address.
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, max: 20, message: 'Too many sign-in attempts. Try again in 15 minutes.' }));
// A ceiling for everything else, against runaway loops and scrapers.
app.use('/api', rateLimit({ windowMs: 60_000, max: 300, message: 'Too many requests. Please slow down.' }));

/** No DB — use to verify the server is reachable from the browser (e.g. http://localhost:3000/api/health). */
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    mongo: mongoose.connection.readyState === 1,
    aiModel: ai.GEMINI_MODEL,
    aiReady: Boolean(process.env.GEMINI_API_KEY),
    aiFallback: Boolean(process.env.GROQ_API_KEY),
  });
});


mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/fitness')
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// MongoDB Schemas
const FoodLogSchema = new mongoose.Schema({
  userId: String,
  date: String, // YYYY-MM-DD
  time: String,
  meal: String,
  description: String,
  parsed: {
    calories: Number,
    protein: Number,
    carbs: Number,
    fat: Number,
    items: [String],
  },
  loggedAt: { type: Date, default: Date.now }
});

const DailySummarySchema = new mongoose.Schema({
  userId: String,
  date: String, // YYYY-MM-DD
  calories: { type: Number, default: 0 },
  protein: { type: Number, default: 0 },
  carbs: { type: Number, default: 0 },
  fat: { type: Number, default: 0 },
  steps: { type: Number, default: 0 },
  volume: { type: Number, default: 0 }
});

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  profile: {
    name: { type: String, default: "User" },
    weight: { type: Number, default: 75 },
    height: { type: Number, default: 175 },
    age: { type: Number, default: 25 },
    goalWeight: { type: Number, default: 70 },
    activityLevel: { type: Number, default: 1.55 },
    goalDeadlineDays: { type: Number, default: 90 }
  },
  createdAt: { type: Date, default: Date.now }
});

const FoodLog = mongoose.model('food_logs', FoodLogSchema);
const DailySummary = mongoose.model('daily_summaries', DailySummarySchema);
const User = mongoose.model('users', UserSchema);

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied' });
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// Auth Endpoints
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    let user;
    
    if (mongoose.connection.readyState === 1) {
      const existing = await User.findOne({ email });
      if (existing) return res.status(400).json({ error: 'Email already exists' });
      const hashedPassword = await bcrypt.hash(password, 10);
      user = new User({ email, password: hashedPassword, profile: { name: name || email.split("@")[0] } });
      await user.save();
    } else if (ALLOW_OFFLINE_AUTH) {
      console.warn("⚠️ MONGODB OFFLINE: Fallback Mock Registration (dev only)");
      user = { _id: "offline_user", email, profile: { name: name || email.split("@")[0] } };
    } else {
      return res.status(503).json({ error: 'Database unavailable. Try again shortly.' });
    }
    
    const token = jwt.sign({ userId: user._id, email: user.email }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { email: user.email, profile: user.profile } });
  } catch (err) {
    console.error("Auth error:", err);
    res.status(500).json({ error: 'Registration failed. Check network connection.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    let profile = { name: email.split("@")[0], weight: 0, height: 0, age: 0, goalWeight: 0, activityLevel: 1.55, goalDeadlineDays: 90 };
    let userId = "offline_user";
    
    if (mongoose.connection.readyState === 1) {
      const user = await User.findOne({ email });
      if (!user) return res.status(400).json({ error: 'User not found' });
      const valid = await bcrypt.compare(password, user.password);
      if (!valid) return res.status(400).json({ error: 'Invalid password' });
      profile = user.profile;
      userId = user._id;
    } else if (ALLOW_OFFLINE_AUTH) {
      console.warn("⚠️ MONGODB OFFLINE: Fallback Mock Login (dev only)");
    } else {
      return res.status(503).json({ error: 'Database unavailable. Try again shortly.' });
    }
    
    const token = jwt.sign({ userId, email }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { email, profile } });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: 'Login failed. Check network connection.' });
  }
});

app.post('/api/user/update', authenticateToken, async (req, res) => {
  try {
    let profile = req.body.profile;
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(req.user.userId);
      if (!user) return res.status(404).json({ error: 'Not found' });
      if (req.body.profile) {
        user.profile = { ...user.profile, ...req.body.profile };
        await user.save();
        profile = user.profile;
      }
    }
    res.json({ success: true, profile });
  } catch (err) {
    console.error("Update error:", err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

app.get('/api/user/sync', authenticateToken, async (req, res) => {
  try {
    let profile = { name: req.user.email ? req.user.email.split("@")[0] : "Athlete", weight: 0, height: 0, age: 0, goalWeight: 0, activityLevel: 1.55, goalDeadlineDays: 90 };
    let summaries = [];
    
    if (mongoose.connection.readyState === 1) {
      const userId = req.user.userId;
      const user = await User.findById(userId);
      if (user && user.profile) profile = user.profile;
      summaries = await DailySummary.find({ userId }).sort({ date: 1 }).limit(30);
    }
    
    res.json({ success: true, profile, dailyLog: summaries });
  } catch (err) {
    console.error("Sync error:", err);
    res.status(500).json({ error: 'Sync failed' });
  }
});

// Endpoint to log food using Gemini APIs
app.post('/api/food/log', authenticateToken, async (req, res) => {
  const userId = req.user.userId;
  const { description, date = new Date().toISOString().split('T')[0] } = req.body;

  if (!description) {
    return res.status(400).json({ error: 'Description is required' });
  }

  try {
    const prompt = `You are a strict AI nutrition expert. Parse the user's food description, estimate the calories and macros, and return purely in JSON format.
    Required JSON schema:
    {
      "meal": "breakfast, lunch, dinner, or snack",
      "time": "HH:mm",
      "calories": 400,
      "protein": 20,
      "carbs": 30,
      "fat": 15,
      "items": ["2 eggs", "toast"]
    }
    
    User Input: ${description}`;

    const parsedData = ai.parseJson(
      await ai.generate({ prompt, temperature: 0.2, maxTokens: 300, json: true }),
    );


    const log = new FoodLog({
      userId,
      date,
      time: parsedData.time,
      meal: parsedData.meal,
      description,
      parsed: {
        calories: parsedData.calories,
        protein: parsedData.protein,
        carbs: parsedData.carbs,
        fat: parsedData.fat,
        items: parsedData.items,
      }
    });

    let summary;
    try {
      await log.save();

      // Update Daily Summary
      summary = await DailySummary.findOneAndUpdate(
        { userId, date },
        { 
          $inc: { 
            calories: parsedData.calories,
            protein: parsedData.protein,
            carbs: parsedData.carbs,
            fat: parsedData.fat
          }
        },
        { upsert: true, new: true, setDefaultsOnInsert: true, maxTimeMS: 2000 }
      );
    } catch (dbErr) {
      console.warn("MongoDB offline or blocked. Bypassing DB save to prevent freezing...");
      summary = {
        userId, date,
        calories: parsedData.calories,
        protein: parsedData.protein,
        carbs: parsedData.carbs,
        fat: parsedData.fat
      };
    }

    res.json({ success: true, log, summary });
  } catch (error) {
    console.error('Error logging food:', error);
    res.status(500).json({ error: 'Failed to log food' });
  }
});

// Endpoint to sync workouts (steps, volume, duration, sets)
app.post('/api/workout/log', authenticateToken, async (req, res) => {
  const userId = req.user.userId;
  const { date = new Date().toISOString().split('T')[0], volume, steps } = req.body;
  try {
    const summary = await DailySummary.findOneAndUpdate(
      { userId, date },
      { 
        $inc: { 
          ...(volume !== undefined && { volume }),
          ...(steps !== undefined && { steps })
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.json({ success: true, summary });
  } catch (error) {
    console.error('Error syncing workout:', error);
    res.status(500).json({ error: 'Failed' });
  }
});

// Endpoint to get logs for a specific day
app.get('/api/food/summary/:date', authenticateToken, async (req, res) => {
  const { date } = req.params;
  const userId = req.user.userId;

  try {
    const logs = await FoodLog.find({ userId, date }).sort({ time: 1 });
    let summary = await DailySummary.findOne({ userId, date });
    
    if (!summary) {
        summary = { userId, date, calories: 0, protein: 0, carbs: 0, fat: 0, steps: 0, volume: 0 };
    }

    res.json({ logs, summary });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch summary' });
  }
});

// ─────────────────────────────────────────────
//  AI endpoints (keys stay on the server) + local exercise library
// ─────────────────────────────────────────────

/** Tiny in-memory per-user limiter: protects the free AI quota from abuse/bugs. */
const AI_LIMITS = { perMinute: 10, perDay: 150 };
const aiUsage = new Map(); // userId -> { minute, minuteCount, day, dayCount }
const aiRateLimit = (req, res, next) => {
  const id = String(req.user?.userId ?? req.ip);
  const now = Date.now();
  const minute = Math.floor(now / 60_000);
  const day = new Date(now).toISOString().slice(0, 10);
  const u = aiUsage.get(id) ?? { minute, minuteCount: 0, day, dayCount: 0 };
  if (u.minute !== minute) { u.minute = minute; u.minuteCount = 0; }
  if (u.day !== day) { u.day = day; u.dayCount = 0; }
  if (u.minuteCount >= AI_LIMITS.perMinute || u.dayCount >= AI_LIMITS.perDay) {
    return res.status(429).json({ error: 'AI limit reached. Please wait a moment and try again.' });
  }
  u.minuteCount++; u.dayCount++;
  aiUsage.set(id, u);
  next();
};

const clamp = (n, min, max, fallback) =>
  Number.isFinite(Number(n)) ? Math.min(Math.max(Number(n), min), max) : fallback;

// Temporary generic endpoint (Phase 1). Phase 3 replaces it with
// purpose-built endpoints whose prompts live on the server.
app.post('/api/ai/generate', authenticateToken, aiRateLimit, async (req, res) => {
  const { prompt, image, json } = req.body ?? {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'prompt is required' });
  }
  if (prompt.length > 8000) return res.status(413).json({ error: 'Prompt too long' });
  try {
    const text = await ai.generate({
      prompt,
      imageB64: typeof image?.data === 'string' ? image.data : null,
      imageMime: typeof image?.mime === 'string' ? image.mime : 'image/jpeg',
      temperature: clamp(req.body.temperature, 0, 1, 0.6),
      maxTokens: clamp(req.body.maxTokens, 64, 800, 512),
      json: Boolean(json),
    });
    res.json({ text });
  } catch (err) {
    console.error('AI error:', err.message);
    const status = err.status === 429 ? 429 : 502;
    res.status(status).json({
      error: status === 429 ? 'AI is busy right now. Try again in a minute.' : 'AI request failed',
    });
  }
});

// Small in-memory cache so the same photo or description never costs tokens twice.
const crypto = require('crypto');
const makeCache = (max) => {
  const m = new Map();
  return {
    get: (k) => m.get(k),
    set: (k, v) => {
      m.set(k, v);
      if (m.size > max) m.delete(m.keys().next().value);
    },
  };
};
const foodCache = makeCache(300);
const barcodeCache = makeCache(500);

// Parse a meal (text, photo, or both) into per-item calories + macros.
// Stateless: the app stores the result (local-first now, Supabase in Phase 2).
app.post('/api/food/parse', authenticateToken, aiRateLimit, async (req, res) => {
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const image = req.body?.image;
  const imageB64 = typeof image?.data === 'string' ? image.data : null;
  const imageMime = ['image/jpeg', 'image/png', 'image/webp'].includes(image?.mime) ? image.mime : 'image/jpeg';
  if (!description && !imageB64) return res.status(400).json({ error: 'Describe what you ate or add a photo.' });
  if (description.length > 500) return res.status(413).json({ error: 'Keep the description under 500 characters.' });
  // ~1.5 MB of base64. The app sends ~60 KB after shrinking, so this only stops mistakes.
  if (imageB64 && imageB64.length > 2_000_000) return res.status(413).json({ error: 'That photo is too large.' });

  const hour = new Date().getHours();
  const cacheKey = crypto.createHash('sha256').update(`${description}|${imageB64 ?? ''}`).digest('hex');
  const cached = foodCache.get(cacheKey);
  if (cached) return res.json(cached);

  const schema = `Return JSON only: {"name": short title (max 5 words), "meal": "breakfast"|"lunch"|"dinner"|"snack", "items": [{"name": food, "qty": amount with unit e.g. "2 pieces" or "1 bowl (200 g)", "kcal": int, "protein": int g, "carbs": int g, "fat": int g, "fiber": int g}]}`;
  const prompt = imageB64
    ? `Identify each food in this photo and estimate its portion from the plate, bowl and cutlery, then its nutrition. Use typical Indian and international recipes. If it isn't food, return {"items": []}.
${description ? `The user adds: ${description}\n` : ''}${schema}
Current hour: ${hour}.`
    : `Estimate nutrition for this meal, item by item. Use typical Indian and international portion sizes when unspecified.
${schema}
Current hour: ${hour}. Meal: ${description}`;
  try {
    const p = ai.parseJson(await ai.generate({ prompt, imageB64, imageMime, temperature: 0.2, maxTokens: 700, json: true, lowRes: true }));
    const num = (v) => Math.max(0, Math.round(Number(v) || 0));
    const meals = ['breakfast', 'lunch', 'dinner', 'snack'];
    const items = (Array.isArray(p.items) ? p.items : [])
      .filter((i) => i && typeof i === 'object')
      .slice(0, 12)
      .map((i) => ({
        name: String(i.name || 'Item').slice(0, 50),
        qty: String(i.qty || '').slice(0, 40),
        kcal: num(i.kcal), protein: num(i.protein), carbs: num(i.carbs), fat: num(i.fat), fiber: num(i.fiber),
      }));
    if (items.length === 0) {
      return res.status(422).json({ error: imageB64 ? "Couldn't find any food in that photo. Try a clearer, closer shot." : "Couldn't read that meal. Try listing the items and amounts." });
    }
    // Totals are the sum of the items, so the breakdown always adds up.
    const sum = (k) => items.reduce((a, i) => a + i[k], 0);
    const result = {
      name: String(p.name || description || 'Meal').slice(0, 60),
      meal: meals.includes(p.meal) ? p.meal : 'snack',
      items,
      kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), fiber: sum('fiber'),
    };
    foodCache.set(cacheKey, result);
    res.json(result);
  } catch (err) {
    console.error('Food parse error:', err.message);
    res.status(err.status === 429 ? 429 : 502).json({ error: err.status === 429 ? 'AI is busy right now. Try again in a minute.' : "Couldn't read that meal. Try listing the items and amounts." });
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

app.get('/api/food/barcode/:code', authenticateToken, async (req, res) => {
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

app.get('/api/food/search', authenticateToken, async (req, res) => {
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

app.get('/api/exercises', authenticateToken, (req, res) => {
  const name = typeof req.query.name === 'string' ? req.query.name.slice(0, 60) : '';
  const muscle = typeof req.query.muscle === 'string' ? req.query.muscle.slice(0, 40) : '';
  if (!name.trim() && !muscle.trim()) return res.status(400).json({ error: 'name or muscle is required' });
  res.json(name.trim() ? exercises.searchByName(name) : exercises.byMuscle(muscle));
});

// Unknown routes and errors: always a short JSON answer, never a stack trace.
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Something went wrong' });
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Server running on port ${port} (http://localhost:${port} and http://127.0.0.1:${port})`);
});
