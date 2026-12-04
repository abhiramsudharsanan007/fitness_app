// The Zenith API. Everything that needs a secret key (AI, USDA) or
// would be blocked in a browser (Open Food Facts) goes through here.
//
//   lib/      shared pieces: auth, AI providers, prompts, schemas, limits
//   routes/   one file per area: coach, food, exercises
//
// Load backend/.env no matter which folder the server is started from.
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');

const ai = require('./lib/ai');
const auth = require('./lib/auth');
const { rateLimit } = require('./lib/limits');

const IS_PROD = process.env.NODE_ENV === 'production';
const port = process.env.PORT || 3000;

if (!auth.configured) {
  console.error('FATAL: set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in backend/.env (see .env.example).');
  process.exit(1);
}

const app = express();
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
// only on the routes that take a picture.
const PHOTO_ROUTES = new Set(['/api/food/parse', '/api/coach/chat']);
const smallJson = express.json({ limit: '100kb' });
const photoJson = express.json({ limit: '8mb' });
app.use((req, res, next) => (PHOTO_ROUTES.has(req.path) ? photoJson : smallJson)(req, res, next));

// A ceiling for everything, against runaway loops and scrapers. (Password
// guessing is limited by Supabase Auth; AI has its own limits in lib/limits.js.)
app.use('/api', rateLimit({ windowMs: 60_000, max: 300, message: 'Too many requests. Please slow down.' }));

/** No sign-in needed: shows the server is reachable (e.g. http://localhost:3000/api/health). */
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiModel: ai.GEMINI_MODEL,
    aiReady: Boolean(process.env.GEMINI_API_KEY),
    aiFallback: Boolean(process.env.GROQ_API_KEY),
  });
});

app.use('/api', require('./routes/coach'));
app.use('/api', require('./routes/food'));
app.use('/api', require('./routes/exercises'));

// Unknown routes and errors: always a short JSON answer, never a stack trace.
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Something went wrong' });
});

// HOST=127.0.0.1 on the server: only Nginx on the same machine can reach the
// API; the internet goes through Nginx. Unset (development): the whole Wi-Fi,
// so a phone can reach it.
const host = process.env.HOST || '0.0.0.0';
app.listen(port, host, () => {
  console.log(`Server running on ${host}:${port} (http://localhost:${port})`);
});
