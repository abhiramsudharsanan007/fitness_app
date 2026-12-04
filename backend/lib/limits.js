// Rate limits, kept in memory (one server process is enough for this app).
//
// - rateLimit(): a plain fixed-window limit per IP, for the whole API.
// - aiLimit(feature): protects the free AI quota. Three checks, all must pass:
//     1. this user, this feature (per minute and per day);
//     2. this user, all AI features together (per day);
//     3. the whole server (per day), so a bug or a crowd can't burn the quota.
//   Limits reset at midnight UTC (5:30 am in India).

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

const FEATURES = {
  coach: { perMinute: 6, perDay: 60, name: 'coach messages' },
  review: { perMinute: 2, perDay: 10, name: 'weekly reviews' },
  food: { perMinute: 10, perDay: 100, name: 'meal estimates' },
  plan: { perMinute: 2, perDay: 10, name: 'training plans' },
};
const USER_PER_DAY = 150;
const serverPerDay = () => Number(process.env.AI_DAILY_BUDGET) || 1500;

const usage = new Map(); // "user|feature" -> { minute, minuteCount, day, dayCount }
const server = { day: '', count: 0 };
const today = () => new Date().toISOString().slice(0, 10);

// Forget yesterday's counters once an hour.
setInterval(() => {
  const d = today();
  for (const [k, v] of usage) if (v.day !== d) usage.delete(k);
}, 3_600_000).unref();

function counter(key, minute, day) {
  let u = usage.get(key);
  if (!u) usage.set(key, (u = { minute, minuteCount: 0, day, dayCount: 0 }));
  if (u.minute !== minute) Object.assign(u, { minute, minuteCount: 0 });
  if (u.day !== day) Object.assign(u, { day, dayCount: 0 });
  return u;
}

function aiLimit(feature) {
  const limit = FEATURES[feature];
  if (!limit) throw new Error(`Unknown AI feature: ${feature}`);
  return (req, res, next) => {
    const user = String(req.user?.userId ?? req.ip);
    const minute = Math.floor(Date.now() / 60_000);
    const day = today();
    const mine = counter(`${user}|${feature}`, minute, day);
    const all = counter(`${user}|*`, minute, day);
    if (server.day !== day) Object.assign(server, { day, count: 0 });

    const deny = (status, error, retry) => {
      res.set('Retry-After', String(retry));
      res.status(status).json({ error });
    };
    if (mine.minuteCount >= limit.perMinute) return deny(429, 'That was a lot at once. Wait a minute and try again.', 60);
    if (mine.dayCount >= limit.perDay) return deny(429, `You've used today's ${limit.perDay} ${limit.name}. They reset tomorrow.`, 3600);
    if (all.dayCount >= USER_PER_DAY) return deny(429, "You've reached today's AI limit. It resets tomorrow.", 3600);
    if (server.count >= serverPerDay()) return deny(503, 'The AI is resting for today. Everything else still works; try again tomorrow.', 3600);

    mine.minuteCount++;
    mine.dayCount++;
    all.dayCount++;
    server.count++;
    next();
  };
}

/** For tests: forget all counters. */
function resetAiUsage() {
  usage.clear();
  Object.assign(server, { day: '', count: 0 });
}

module.exports = { rateLimit, aiLimit, resetAiUsage, FEATURES, USER_PER_DAY };
