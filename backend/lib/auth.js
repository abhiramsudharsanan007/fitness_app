// Sign-in: the app signs in with Supabase Auth and sends its access token.
// We ask Supabase whether the token is valid (no shared secret needed here)
// and remember the answer for a few minutes, so most requests cost nothing.
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || '';
const configured = Boolean(SUPABASE_URL && SUPABASE_KEY);

const tokenCache = new Map(); // token -> { user, until }
const TOKEN_TTL = 5 * 60_000;

/** Milliseconds-since-1970 expiry inside a JWT, without trusting anything else in it. */
function tokenExpiry(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return Number(payload.exp) * 1000 || 0;
  } catch {
    return 0;
  }
}

async function verifySupabaseToken(token) {
  const now = Date.now();
  const cached = tokenCache.get(token);
  if (cached && cached.until > now) return cached.user;
  const expires = tokenExpiry(token);
  if (!expires || expires <= now) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`Supabase auth answered ${res.status}`);
  const u = await res.json();
  const user = { userId: u.id, email: u.email };
  if (tokenCache.size > 5000) tokenCache.clear();
  tokenCache.set(token, { user, until: Math.min(now + TOKEN_TTL, expires) });
  return user;
}

/** Express middleware: sets req.user or answers 401. */
async function authenticateToken(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Please sign in.' });
  try {
    const user = await verifySupabaseToken(token);
    if (!user) return res.status(401).json({ error: 'Your session has ended. Please sign in again.' });
    req.user = user;
    next();
  } catch (err) {
    console.error('Auth check failed:', err.message);
    res.status(503).json({ error: 'Sign-in service is unreachable. Try again in a moment.' });
  }
}

module.exports = { authenticateToken, configured };
