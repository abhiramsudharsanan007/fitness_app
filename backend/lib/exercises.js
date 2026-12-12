// ─────────────────────────────────────────────
//  Exercise library — local, free, no API key.
//  Data: free-exercise-db (github.com/yuhonas/free-exercise-db), public domain (Unlicense).
//  Loaded once into memory at startup; searches cost nothing.
// ─────────────────────────────────────────────
const IMAGE_BASE = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/';

// Muscle names the app uses → muscle names in the dataset.
const MUSCLE_ALIASES = {
  pectorals: 'chest',
  chest: 'chest',
  lats: 'lats',
  back: 'lats',
  'middle back': 'middle back',
  'lower back': 'lower back',
  traps: 'traps',
  delts: 'shoulders',
  shoulders: 'shoulders',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearms',
  abs: 'abdominals',
  abdominals: 'abdominals',
  quads: 'quadriceps',
  quadriceps: 'quadriceps',
  hamstrings: 'hamstrings',
  glutes: 'glutes',
  calves: 'calves',
};

// Which broad body part each dataset muscle belongs to (for display).
const BODY_PART = {
  chest: 'chest',
  lats: 'back',
  'middle back': 'back',
  'lower back': 'back',
  traps: 'back',
  shoulders: 'shoulders',
  neck: 'neck',
  biceps: 'upper arms',
  triceps: 'upper arms',
  forearms: 'lower arms',
  abdominals: 'waist',
  quadriceps: 'upper legs',
  hamstrings: 'upper legs',
  glutes: 'upper legs',
  adductors: 'upper legs',
  abductors: 'upper legs',
  calves: 'lower legs',
};

// Fix mis-encoded characters present in the source data (e.g. "Â°" → "°").
const clean = (s) => String(s).replace(/Â/g, '').replace(/\s+/g, ' ').trim();

const raw = require('../data/exercises.json');

/** Normalised to the shape the app already renders. */
const EXERCISES = raw.map((e) => {
  const primary = e.primaryMuscles?.[0] ?? 'full body';
  return {
    id: e.id,
    name: clean(e.name),
    target: primary,
    bodyPart: e.category === 'cardio' ? 'cardio' : (BODY_PART[primary] ?? 'other'),
    equipment: e.equipment ?? 'body only',
    level: e.level,
    category: e.category,
    secondaryMuscles: e.secondaryMuscles ?? [],
    instructions: (e.instructions ?? []).map(clean),
    gifUrl: e.images?.[0] ? IMAGE_BASE + e.images[0] : null,
    images: (e.images ?? []).map((p) => IMAGE_BASE + p),
    _search: clean(e.name).toLowerCase(),
  };
});

const LEVEL_RANK = { beginner: 0, intermediate: 1, expert: 2 };
const strip = ({ _search, ...rest }) => rest;

// Plain names ("Bench press") for library exercises live in exercise-names.js.
const { nameKey, ALIASES } = require('./exercise-names');
const guides = new Map(EXERCISES.map((e) => [nameKey(e.name), e]));

/** Return only an exact movement or a known alias, never a fuzzy substitute. */
function guideFor(name) {
  const key = nameKey(name);
  const exercise = guides.get(key) ?? guides.get(ALIASES[key]);
  return exercise ? strip(exercise) : null;
}

// Specialist variants that should not outrank the standard version of a lift.
const NICHE = /\b(chains?|bands?|plate movers|powerlifting|jerk|partner|sled|board)\b/;
// Common gym equipment ranks above exotic equipment.
const COMMON_EQUIPMENT = new Set(['barbell', 'dumbbell', 'body only', 'cable', 'machine']);

/** Lower is better. */
function relevance(e, q) {
  let score = 0;
  if (e._search === q || e._search === `${q}s`) score -= 10;
  if (e._search === `barbell ${q}` || e._search === `dumbbell ${q}`) score -= 6; // the classic version
  if (!e._search.includes(q)) score += 3; // words matched, but not as a phrase
  if (NICHE.test(e._search)) score += 4;
  if (!COMMON_EQUIPMENT.has(e.equipment)) score += 1;
  if (e.category !== 'strength') score += 1;
  score += (LEVEL_RANK[e.level] ?? 1) * 0.5;
  return score;
}

/** Search by name. Every word must match; standard versions of a lift rank first. */
function searchByName(query, limit = 20) {
  const q = query.toLowerCase().trim();
  const words = q.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return EXERCISES.filter((e) => words.every((w) => e._search.includes(w)))
    .map((e) => ({ e, score: relevance(e, q) }))
    .sort((a, b) => a.score - b.score || a.e.name.length - b.e.name.length)
    .slice(0, limit)
    .map(({ e }) => strip(e));
}

/** List exercises for a muscle, strength/compound and beginner-friendly first. */
function byMuscle(muscle, limit = 20) {
  const key = muscle.toLowerCase().trim();
  const list =
    key === 'cardio' || key === 'cardiovascular system'
      ? EXERCISES.filter((e) => e.category === 'cardio')
      : EXERCISES.filter((e) => e.target === (MUSCLE_ALIASES[key] ?? key));
  return list
    .slice()
    .sort(
      (a, b) =>
        (NICHE.test(a._search) ? 1 : 0) - (NICHE.test(b._search) ? 1 : 0) ||
        (a.category === 'strength' ? 0 : 1) - (b.category === 'strength' ? 0 : 1) ||
        (LEVEL_RANK[a.level] ?? 1) - (LEVEL_RANK[b.level] ?? 1) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit)
    .map(strip);
}

/** A region can include several primary muscles, e.g. lats, traps and lower back. */
function byRegion(muscles, limit = 20) {
  const lists = muscles.map((muscle) => byMuscle(muscle, limit));
  const exercises = new Map();
  for (let i = 0; i < limit && exercises.size < limit; i++) {
    for (const list of lists) {
      const item = list[i];
      if (item) exercises.set(item.id, item);
    }
  }
  return Array.from(exercises.values()).slice(0, limit);
}

module.exports = { searchByName, byMuscle, byRegion, guideFor, count: EXERCISES.length };
