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

app.use(cors());
app.use(express.json({ limit: '8mb' })); // room for one compressed photo (base64)

/** No DB — use to verify the server is reachable from the browser (e.g. http://localhost:3000/api/health). */
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, mongo: mongoose.connection.readyState === 1, aiModel: ai.GEMINI_MODEL });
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
      maxTokens: clamp(req.body.maxTokens, 64, 1024, 512),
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

// Parse a meal description into calories + macros. Stateless: the app stores
// the result (local-first now, Supabase in Phase 2).
app.post('/api/food/parse', authenticateToken, aiRateLimit, async (req, res) => {
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (!description) return res.status(400).json({ error: 'Describe what you ate.' });
  if (description.length > 500) return res.status(413).json({ error: 'Keep the description under 500 characters.' });
  const hour = new Date().getHours();
  const prompt = `Estimate nutrition for this meal, item by item. Use typical Indian and international portion sizes when unspecified.
Return JSON only: {"name": short title (max 5 words), "meal": "breakfast"|"lunch"|"dinner"|"snack", "items": [{"name": food, "qty": amount with unit e.g. "2 pieces" or "1 bowl (200 g)", "kcal": int, "protein": int g, "carbs": int g, "fat": int g, "fiber": int g}]}
Current hour: ${hour}. Meal: ${description}`;
  try {
    const p = ai.parseJson(await ai.generate({ prompt, temperature: 0.2, maxTokens: 700, json: true }));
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
    if (items.length === 0) throw new Error('No items in the model reply');
    // Totals are the sum of the items, so the breakdown always adds up.
    const sum = (k) => items.reduce((a, i) => a + i[k], 0);
    res.json({
      name: String(p.name || description).slice(0, 60),
      meal: meals.includes(p.meal) ? p.meal : 'snack',
      items,
      kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), fiber: sum('fiber'),
    });
  } catch (err) {
    console.error('Food parse error:', err.message);
    res.status(err.status === 429 ? 429 : 502).json({ error: "Couldn't read that meal. Try listing the items and amounts." });
  }
});

app.get('/api/exercises', authenticateToken, (req, res) => {
  const name = typeof req.query.name === 'string' ? req.query.name.slice(0, 60) : '';
  const muscle = typeof req.query.muscle === 'string' ? req.query.muscle.slice(0, 40) : '';
  if (!name.trim() && !muscle.trim()) return res.status(400).json({ error: 'name or muscle is required' });
  res.json(name.trim() ? exercises.searchByName(name) : exercises.byMuscle(muscle));
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Server running on port ${port} (http://localhost:${port} and http://127.0.0.1:${port})`);
});
