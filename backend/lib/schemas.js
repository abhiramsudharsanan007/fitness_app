// What each endpoint accepts. Every request body is checked here before any
// work (or AI call) happens; anything unexpected gets a clear 400.
//
// Numbers from the user's own log are clamped into a sane range rather than
// rejected: a typo like a 9,000 kg weigh-in shouldn't break the coach.
// Free text is trimmed, stripped of control characters and capped, because it
// ends up inside a prompt.
const { z } = require('zod');

/** A finite number, clamped to [min, max] and rounded to `digits`. */
const bounded = (min, max, digits = 0) =>
  z
    .number({ message: 'Expected a number' })
    .finite()
    .transform((v) => {
      const f = 10 ** digits;
      return Math.round(Math.min(max, Math.max(min, v)) * f) / f;
    });

/** Single-line text for a prompt: no newlines or control characters, capped. */
const line = (max) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max));

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date like 2026-12-03');

const image = z.object({
  data: z
    .string()
    .min(100, 'That photo is empty.')
    // ~1.5 MB of base64. The app sends ~60 KB after shrinking, so this only stops mistakes.
    .max(2_000_000, 'That photo is too large.')
    .regex(/^[A-Za-z0-9+/=\r\n]+$/, "That photo couldn't be read."),
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp']).catch('image/jpeg'),
});

// ── Meal parsing ────────────────────────────────────────────
const foodParse = z
  .object({
    description: z.string().trim().max(500, 'Keep the description under 500 characters.').default(''),
    image: image.optional(),
    /** The user's local hour, to guess breakfast/lunch/dinner (the server may be in another time zone). */
    hour: z.number().int().min(0).max(23).optional(),
  })
  .refine((b) => b.description || b.image, { message: 'Describe what you ate or add a photo.' });

/** "It was paneer, not chicken": an estimate plus what to change about it. */
const foodFix = z.object({
  correction: line(200).refine((s) => s.length > 1, { message: 'Say what to change.' }),
  meal: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  name: line(100),
  items: z
    .array(
      z.object({
        name: line(100),
        qty: line(80).default(''),
        kcal: bounded(0, 10_000),
        protein: bounded(0, 1000),
        carbs: bounded(0, 2000),
        fat: bounded(0, 1000),
        fiber: bounded(0, 500).default(0),
      }),
    )
    .min(1, 'There is no meal to fix.')
    .max(20),
});

// ── Coach ───────────────────────────────────────────────────
const diet = z.object({
  diet: z.enum(['vegan', 'veg', 'egg', 'nonveg']),
  meats: z.array(z.enum(['chicken', 'fish', 'seafood', 'mutton'])).max(4).default([]),
  cuisines: z.array(z.enum(['south', 'north', 'global'])).max(3).default([]),
});

const coachContext = z.object({
  profile: z.object({
    name: line(40).optional(),
    sex: z.enum(['male', 'female']),
    age: bounded(10, 100),
    heightCm: z.literal(0).or(bounded(100, 250)),
    weightKg: z.literal(0).or(bounded(25, 350, 1)),
    goalWeightKg: z.literal(0).or(bounded(25, 350, 1)),
    goalDays: z.literal(0).or(bounded(1, 2000)),
  }),
  diet: diet.nullish(),
  targets: z.object({
    kcal: bounded(0, 10000),
    protein: bounded(0, 500),
    waterMl: bounded(0, 10000),
    steps: bounded(0, 100000),
  }),
  today: z.object({
    kcal: bounded(0, 20000),
    protein: bounded(0, 1000),
    waterMl: bounded(0, 20000),
    steps: bounded(0, 200000),
  }),
  week: z.object({
    workouts: bounded(0, 50),
    lifts: z.array(line(40)).max(12).default([]),
    loggedDays: bounded(0, 7),
    avgKcal: bounded(0, 20000),
    avgSleep: bounded(0, 24, 1),
    avgSteps: bounded(0, 200000),
    avgMood: bounded(1, 5, 1).nullish(),
  }),
  weight: z
    .object({
      first: z.object({ kg: bounded(25, 350, 1), date: isoDate }),
      last: z.object({ kg: bounded(25, 350, 1), date: isoDate }),
    })
    .nullish(),
});

const coachChat = z
  .object({
    message: z.string().trim().max(1000, 'Keep your question under 1,000 characters.').default(''),
    // The last few turns, so follow-up questions make sense. Older ones are dropped.
    history: z
      .array(z.object({ role: z.enum(['user', 'coach']), text: z.string().max(4000).transform((s) => s.trim().slice(0, 600)) }))
      .max(20)
      .default([])
      .transform((h) => h.slice(-6)),
    context: coachContext,
    image: image.optional(),
  })
  .refine((b) => b.message || b.image, { message: 'Ask a question or add a photo.' });

// ── Weekly training plan ────────────────────────────────────
const coachPlan = z.object({
  days: z.number().int().min(1).max(6),
  weekday: z.number().int().min(0).max(6).optional(),
  equipment: z.enum(['gym', 'dumbbells', 'none']),
  goal: z.enum(['lean', 'athletic', 'muscular', 'toned', 'strong', 'healthy']).optional(),
  experience: z.enum(['new', 'some', 'years']).optional(),
  request: line(300).optional(),
  context: coachContext,
});

// ── Weekly review ───────────────────────────────────────────
const period = z.object({
  foodDays: bounded(0, 7),
  avgKcal: bounded(0, 20000),
  avgProtein: bounded(0, 1000),
  workouts: bounded(0, 50),
  volume: bounded(0, 10_000_000),
  avgSteps: bounded(0, 200000),
  avgSleep: bounded(0, 24, 1),
  avgWaterL: bounded(0, 20, 1),
  weightStart: bounded(25, 350, 1).nullish(),
  weightEnd: bounded(25, 350, 1).nullish(),
  perfectDays: bounded(0, 7),
});

const weeklyReview = z.object({
  goal: z.object({ weightKg: bounded(25, 350, 1), goalWeightKg: bounded(25, 350, 1) }),
  targets: z.object({ kcal: bounded(0, 10000), protein: bounded(0, 500), steps: bounded(0, 100000), sleepHours: bounded(0, 24, 1) }),
  week: period,
  previous: period.pick({ avgKcal: true, avgProtein: true, workouts: true }),
  lifts: z.array(line(40)).max(3).default([]),
});

/** Express middleware: replace req.body with the checked, cleaned version or answer 400. */
const validate = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.body ?? {});
  if (!r.success) {
    const issue = r.error.issues[0];
    const where = issue.path.length ? ` (${issue.path.join('.')})` : '';
    // Our own messages are written for people; zod's defaults get the field name.
    const custom = issue.code === 'custom' || /[.!]$/.test(issue.message);
    return res.status(400).json({ error: custom ? issue.message : `Invalid request${where}: ${issue.message}` });
  }
  req.body = r.data;
  next();
};

module.exports = { foodParse, foodFix, coachChat, coachContext, coachPlan, weeklyReview, validate };
