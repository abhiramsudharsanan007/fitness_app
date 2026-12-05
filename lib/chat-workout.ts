// Training written in plain words, read on the device (no AI): "bench press
// 3x10 at 60 kg, squats 5x5 100kg", "did 3 sets of 12 pull ups", "ran 30 min",
// and the workouts the coach writes ("- Bench press: 3 x 8-10"). Used by the
// Coach chat to offer a workout log. Tested in tests/chat-intent.test.ts.

export interface LiftLine {
  name: string;
  sets: number;
  reps: number;
  /** 0 when no weight was given (bodyweight or not said). */
  kg: number;
}

export interface Activity {
  minutes: number;
  /** What it was, e.g. "Running", or null for a plain "worked out for 45 min". */
  label: string | null;
}

const ACTIVITIES: [RegExp, string | null][] = [
  [/\b(ran|run|running|jog(?:ged|ging)?)\b/i, "Running"],
  [/\b(walk(?:ed|ing)?|hike|hiked|hiking)\b/i, "Walking"],
  [/\b(cycl(?:ed|ing)|bike|biked|biking|spin(?:ning)?)\b/i, "Cycling"],
  [/\b(swim|swam|swimming)\b/i, "Swimming"],
  [/\b(yoga)\b/i, "Yoga"],
  [/\b(pilates)\b/i, "Pilates"],
  [/\b(hiit|cardio|treadmill|elliptical|rowing|zumba|danc(?:e|ed|ing))\b/i, "Cardio"],
  [/\b(stretch(?:ed|ing)?|mobility)\b/i, "Stretching"],
  [/\b(football|soccer|cricket|badminton|tennis|basketball|volleyball|squash|table tennis)\b/i, "Sport"],
  [/\b(gym|work(?:ed)?\s*out|workout|exercis(?:e|ed|ing)|train(?:ed|ing)|lift(?:ed|ing)|weights)\b/i, null],
];

const LEAD = /^(?:today\s+)?(?:i\s+)?(?:just\s+)?(?:have\s+|'ve\s+)?(?:did|done|do|completed|finished|trained|log(?:ged)?|add(?:ed)?|track(?:ed)?)\s+/i;
const FILLER = /\b(?:sets?|reps?|of|at|with|for|each|kg|kgs|kilos?|lbs?|pounds|bodyweight|bw|i|did|done|the|a|an|my|today|then|also|plus|x)\b/gi;

// Sentence case, as the app names exercises ("Bench press").
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One line or phrase: "bench press 3x10 at 60 kg" → a lift, or null. */
function lift(raw: string): LiftLine | null {
  let s = raw.replace(/^[\s\-*•·]+|^\s*\d+[.)]\s+/g, "").replace(LEAD, "").trim();
  let sets = 0;
  let reps = 0;
  const xy = s.match(/(\d{1,2})\s*(?:x|×|\*)\s*(\d{1,3})(?:\s*[-–]\s*\d{1,3})?(?:\s*reps?)?/i);
  const setsOf = s.match(/(\d{1,2})\s*sets?\s*(?:of|x|×|,)?\s*(\d{1,3})(?:\s*[-–]\s*\d{1,3})?\s*(?:reps?)?/i);
  const onlyReps = s.match(/(\d{1,3})(?:\s*[-–]\s*\d{1,3})?\s*reps?\b/i);
  const m = xy ?? setsOf;
  if (m) {
    sets = +m[1];
    reps = +m[2];
    s = s.replace(m[0], " ");
  } else if (onlyReps) {
    sets = 1;
    reps = +onlyReps[1];
    s = s.replace(onlyReps[0], " ");
  } else return null;

  let kg = 0;
  const w = s.match(/(?:@|at|with)?\s*(\d{1,3}(?:[.,]\d+)?)\s*(kg|kgs|kilos?|lbs?|pounds)\b/i) ?? s.match(/(?:@|at)\s*(\d{1,3}(?:[.,]\d+)?)\b/i);
  if (w) {
    const n = parseFloat(w[1].replace(",", "."));
    kg = w[2] && /^(lb|pound)/i.test(w[2]) ? n * 0.45359237 : n;
    s = s.replace(w[0], " ");
  }

  const name = s
    .replace(/[:–—(),.;!]/g, " ")
    .replace(/[-]+(?=\s|$)/g, " ")
    .replace(FILLER, " ")
    .replace(/\d+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!/[a-z]{3,}/i.test(name) || name.length > 40 || name.split(" ").length > 5) return null;
  if (sets < 1 || sets > 20 || reps < 1 || reps > 100 || kg < 0 || kg > 500) return null;
  return { name: title(name.toLowerCase()), sets, reps, kg: Math.round(kg * 10) / 10 };
}

/** All the lifts in a message or a coach reply, in order. */
export function parseLifts(text: string): LiftLine[] {
  return text
    .split(/\n|;|,(?!\d)|\band\b|\bthen\b|\+/i)
    .map((p) => lift(p))
    .filter((l): l is LiftLine => l !== null);
}

/** "ran 30 min", "45 minutes of yoga", "gym for an hour" → minutes and what it was. */
export function parseActivity(text: string): Activity | null {
  const kind = ACTIVITIES.find(([re]) => re.test(text));
  if (!kind) return null;
  let minutes = 0;
  const m = text.match(/(\d{1,3}(?:[.,]\d+)?)\s*(minutes?|mins?|min|hours?|hrs?|hr|h)\b/i);
  if (m) minutes = parseFloat(m[1].replace(",", ".")) * (/^h/i.test(m[2]) ? 60 : 1);
  else if (/\bhalf an hour\b/i.test(text)) minutes = 30;
  else if (/\b(an|one) hour\b/i.test(text)) minutes = 60;
  minutes = Math.round(minutes);
  return minutes >= 1 && minutes <= 600 ? { minutes, label: kind[1] } : null;
}
