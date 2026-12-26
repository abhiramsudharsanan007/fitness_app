// ─────────────────────────────────────────────
//  One name per movement. The exercise library uses long names
//  ("Barbell Bench Press - Medium Grip"); logs, plans and routines use plain
//  ones ("Bench press"). Both sides go through these tables, so history, the
//  lifting coach and the weekly plan see them as the same exercise.
//  Small on purpose: the app imports it without the 1 MB library.
// ─────────────────────────────────────────────

/** "Bench press" and "bench-press" → "benchpress". */
const nameKey = (name) => String(name).toLowerCase().replace(/[^a-z0-9]/g, '');

// Library exercise → the plain name the app shows and saves.
const PLAIN = {
  barbellbenchpressmediumgrip: 'Bench press',
  barbellsquat: 'Squat',
  barbelldeadlift: 'Deadlift',
  pushups: 'Push-up',
  pullups: 'Pull-up',
  bentoverbarbellrow: 'Barbell row',
  dumbbellbicepcurl: 'Dumbbell curl',
  buttliftbridge: 'Glute bridge',
  standingcalfraises: 'Standing calf raise',
  standingmilitarypress: 'Overhead press',
  widegriplatpulldown: 'Lat pulldown',
  sidelateralraise: 'Lateral raise',
  lyinglegcurls: 'Leg curl',
  barbellhipthrust: 'Hip thrust',
  benchdips: 'Bench dip',
};

// Other names people and older workouts use → the library exercise.
const ALIASES = {
  benchpress: 'barbellbenchpressmediumgrip',
  barbellbenchpress: 'barbellbenchpressmediumgrip',
  squat: 'barbellsquat',
  backsquat: 'barbellsquat',
  barbellbacksquat: 'barbellsquat',
  deadlift: 'barbelldeadlift',
  pushup: 'pushups',
  pullup: 'pullups',
  barbellrow: 'bentoverbarbellrow',
  bentoverrow: 'bentoverbarbellrow',
  dumbbellcurl: 'dumbbellbicepcurl',
  glutebridge: 'buttliftbridge',
  bodyweightglutebridge: 'buttliftbridge',
  standingcalfraise: 'standingcalfraises',
  overheadpress: 'standingmilitarypress',
  militarypress: 'standingmilitarypress',
  latpulldown: 'widegriplatpulldown',
  lateralraise: 'sidelateralraise',
  legcurl: 'lyinglegcurls',
  hipthrust: 'barbellhipthrust',
  benchdip: 'benchdips',
  singlelegbridge: 'singlelegglutebridge',
  kneelingglutekickback: 'glutekickback',
  donkeykick: 'glutekickback',
  donkeykicks: 'glutekickback',
};

/** The same key for every name of one movement: compare exercises with this. */
const exerciseKey = (name) => {
  const key = nameKey(name);
  return ALIASES[key] ?? key;
};

/** The plain name for a library exercise; any other name comes back as typed. */
const plainName = (name) => PLAIN[nameKey(name)] ?? String(name).trim();

module.exports = { nameKey, exerciseKey, plainName, ALIASES };
