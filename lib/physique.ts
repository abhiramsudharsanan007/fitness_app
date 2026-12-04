// Body goals: from "I want to look lean / athletic / muscular" to a goal
// weight and a plan in phases (lose fat, build muscle, or both at once).
// Pure maths on the device, tested in tests/physique.test.ts.
//
// Sources for the numbers:
// - body-fat ranges per look: ACE body-fat categories and common coaching ranges;
// - fat loss 0.5–1% of body weight a week (Helms et al. 2014);
// - lean gain 0.25–0.5% a week, slower with training age (Iraki et al. 2019);
// - natural muscle ceiling around FFMI 25 for men (Kouri et al. 1995), ~21 for women;
// - body fat from BMI when nothing better is known (Deurenberg et al. 1991, ±4–5%).
import { addDays, dateKey, fromKey } from "./date";
import { bmi, Sex } from "./health";

export type BodyGoal = "lean" | "athletic" | "muscular" | "toned" | "strong" | "healthy";
export type Pace = "gentle" | "steady" | "faster";
export type Experience = "new" | "some" | "years";
export type PhaseKind = "cut" | "gain" | "recomp" | "maintain";

/** What the person chose, saved on the profile (in `health.physique`). */
export interface Physique {
  goal: BodyGoal;
  /** Body fat % when the goal was set. */
  bodyFat: number;
  bfSource: "picked" | "estimated" | "measured";
  experience: Experience;
  pace: Pace;
  /** yyyy-mm-dd the goal was set. */
  setOn: string;
  /** Weight (kg) when the goal was set, to follow body fat as weight changes. */
  startKg?: number;
}

type Range = [number, number];

export interface GoalInfo {
  key: BodyGoal;
  label: string;
  blurb: string;
  /** Target body fat % range by sex. */
  bf: Record<Sex, Range>;
  /** How much muscle the look needs on top of today's: 0 none, 1 some, 2 a lot. */
  muscle: 0 | 1 | 2;
}

export const GOALS: GoalInfo[] = [
  { key: "lean", label: "Lean", blurb: "Low body fat, visible definition", bf: { male: [10, 13], female: [18, 21] }, muscle: 0 },
  { key: "athletic", label: "Athletic", blurb: "Fit and balanced, some muscle", bf: { male: [12, 15], female: [20, 24] }, muscle: 1 },
  { key: "muscular", label: "Muscular", blurb: "Bigger, fuller muscles", bf: { male: [12, 16], female: [20, 25] }, muscle: 2 },
  { key: "toned", label: "Toned", blurb: "Firm and shapely, not bulky", bf: { male: [13, 17], female: [21, 25] }, muscle: 1 },
  { key: "strong", label: "Strong", blurb: "Lift more; looks come second", bf: { male: [15, 20], female: [22, 28] }, muscle: 2 },
  { key: "healthy", label: "Healthier", blurb: "A healthy weight and waist", bf: { male: [15, 22], female: [23, 31] }, muscle: 0 },
];

export const goalInfo = (g: BodyGoal) => GOALS.find((x) => x.key === g) ?? GOALS[0];

/** The figures to pick "where you are now" from: the middle of each band. */
export const BF_LEVELS: Record<Sex, number[]> = {
  male: [10, 15, 20, 25, 30, 36],
  female: [18, 23, 28, 33, 38, 44],
};

export const PACES: { key: Pace; label: string; hint: string }[] = [
  { key: "gentle", label: "Gentle", hint: "Easiest to keep up" },
  { key: "steady", label: "Steady", hint: "A good balance" },
  { key: "faster", label: "Faster", hint: "Harder, quicker" },
];

export const EXPERIENCE: { key: Experience; label: string }[] = [
  { key: "new", label: "New to lifting" },
  { key: "some", label: "Under 2 years" },
  { key: "years", label: "2+ years" },
];

/** Share of body weight lost per week in a fat-loss phase. */
const CUT_RATE: Record<Pace, number> = { gentle: 0.005, steady: 0.0075, faster: 0.01 };
/** Most body weight gained per week while building muscle (share of weight). */
const GAIN_RATE: Record<Pace, number> = { gentle: 0.0025, steady: 0.0035, faster: 0.005 };
/** Weight gained for each kg of muscle: some fat comes with it, more at a faster pace. */
const GAIN_PER_MUSCLE: Record<Pace, number> = { gentle: 1.6, steady: 2, faster: 2.5 };
/** Lean mass a person can add per month (kg), by sex and training age. */
const MUSCLE_PER_MONTH: Record<Sex, Record<Experience, number>> = {
  male: { new: 0.9, some: 0.5, years: 0.25 },
  female: { new: 0.45, some: 0.25, years: 0.12 },
};
/** Extra lean mass each look asks for (kg, men; women about half). */
const MUSCLE_WANTED = [0, 3, 6];
/** Fat-free mass index ceiling for drug-free lifters. */
const FFMI_CAP: Record<Sex, number> = { male: 25, female: 21 };
/** No plan goes below these, whatever the goal. */
const BF_FLOOR: Record<Sex, number> = { male: 8, female: 16 };
const MAX_PHASE_WEEKS = 26;

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Body fat % from BMI, age and sex (Deurenberg). Rough: ±4–5%. */
export function estimateBodyFat(sex: Sex, age: number, weightKg: number, heightCm: number) {
  const b = bmi(weightKg, heightCm);
  if (!b || !age) return null;
  const bf = 1.2 * b + 0.23 * age - 10.8 * (sex === "male" ? 1 : 0) - 5.4;
  return Math.round(clamp(bf, 5, 60));
}

/** The picked figure closest to a body-fat value. */
export const nearestLevel = (sex: Sex, bf: number) =>
  BF_LEVELS[sex].reduce((best, v) => (Math.abs(v - bf) < Math.abs(best - bf) ? v : best), BF_LEVELS[sex][0]);

/** Fat-free mass index, normalised to 1.8 m. */
export const ffmi = (leanKg: number, heightCm: number) => {
  const h = heightCm / 100;
  return r1(leanKg / (h * h) + 6.1 * (1.8 - h));
};

export interface Phase {
  kind: PhaseKind;
  weeks: number;
  fromKg: number;
  toKg: number;
  /** Body fat % expected at the end. */
  bfEnd: number;
  /** Short title, e.g. "Lose fat". */
  title: string;
  /** One line on what happens. */
  detail: string;
}

export interface PhysiquePlan {
  goal: GoalInfo;
  targetBf: Range;
  /** Goal weight as a range (kg): the ends of the target body-fat range. */
  target: { low: number; mid: number; high: number };
  leanNow: number;
  leanTarget: number;
  phases: Phase[];
  totalWeeks: number;
  /** Things worth saying: caps applied, safety notes. */
  notes: string[];
}

export interface PlanInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFat: number;
  goal: BodyGoal;
  pace: Pace;
  experience: Experience;
}

/**
 * The plan for a body goal. Phases run in order: lose fat first when body
 * fat is well above the target, build muscle after (or straight away when
 * already lean), or both at once for newer lifters close to the target.
 */
export function planPhysique(input: PlanInput): PhysiquePlan {
  const { sex, age, heightCm: h, goal: key, experience } = input;
  const w = input.weightKg;
  const goal = goalInfo(key);
  const notes: string[] = [];
  const minor = age > 0 && age < 18;
  const pace: Pace = minor ? "gentle" : input.pace;
  if (minor && input.pace !== "gentle") notes.push("Under 18, the plan keeps a gentle pace while you're still growing.");

  const bf = clamp(input.bodyFat, 4, 60);
  const floor = BF_FLOOR[sex];
  const targetBf: Range = [Math.max(floor, goal.bf[sex][0]), Math.max(floor, goal.bf[sex][1])];
  const bfMid = (targetBf[0] + targetBf[1]) / 2;
  const leanNow = w * (1 - bf / 100);

  // Muscle the look asks for, held under the natural ceiling.
  const hM = h / 100;
  const leanCap = (FFMI_CAP[sex] - 6.1 * (1.8 - hM)) * hM * hM;
  let muscle = MUSCLE_WANTED[goal.muscle] * (sex === "female" ? 0.5 : 1);
  if (leanNow + muscle > leanCap) {
    muscle = Math.max(0, leanCap - leanNow);
    if (goal.muscle > 0) notes.push("You're near the natural limit for muscle, so the plan aims for less new muscle and more definition.");
  }
  const leanTarget = leanNow + muscle;

  // Goal weight range, never below a BMI of 18.5.
  const minHealthy = 18.5 * hM * hM;
  let low = leanTarget / (1 - targetBf[0] / 100);
  let high = leanTarget / (1 - targetBf[1] / 100);
  let mid = leanTarget / (1 - bfMid / 100);
  if (key === "healthy" && bmi(w, h) < 18.5) {
    // Underweight: a healthy BMI matters more here than an exact body fat.
    [low, mid, high] = [minHealthy, 20.5 * hM * hM, 22 * hM * hM];
  }
  if (low < minHealthy) {
    low = Math.max(low, minHealthy);
    mid = Math.max(mid, minHealthy);
    high = Math.max(high, minHealthy);
    notes.push("The goal is kept at or above a healthy minimum weight for your height.");
  }

  const phases: Phase[] = [];
  let kg = w;
  let bfNow = bf;
  const underweight = bmi(w, h) < 18.5;

  // 1) Lose fat when clearly above the target range.
  const recompBand = experience === "new" && goal.muscle > 0 && bf <= targetBf[1] + 4;
  if (!underweight && bf > targetBf[1] + (recompBand ? 4 : 1)) {
    const endKg = Math.max(minHealthy, leanNow / (1 - bfMid / 100));
    let weeks = Math.ceil((kg - endKg) / (kg * CUT_RATE[pace]));
    let toKg = endKg;
    if (weeks > MAX_PHASE_WEEKS * 2) {
      // Very long cuts are split: the first stretch, then a review.
      weeks = MAX_PHASE_WEEKS * 2;
      toKg = kg - weeks * kg * CUT_RATE[pace] * 0.9;
      notes.push("That's a long way, so the plan covers the first year; after that it updates from your progress.");
    }
    const bfEnd = r1(Math.max(targetBf[0], (1 - leanNow / toKg) * 100));
    phases.push({
      kind: "cut",
      weeks,
      fromKg: r1(kg),
      toKg: r1(toKg),
      bfEnd,
      title: "Lose fat",
      detail: `About ${r1(kg * CUT_RATE[pace])} kg a week, keeping your muscle with lifting and protein.`,
    });
    kg = toKg;
    bfNow = bfEnd;
  } else if (recompBand && bf > targetBf[1]) {
    // 2) New lifters near the target can lose fat and gain muscle together.
    const weeks = 16;
    const gained = Math.min(muscle, MUSCLE_PER_MONTH[sex].new * (weeks / 4.35));
    const toKg = Math.max(minHealthy, kg - (kg * (bf - bfMid)) / 100 / 2 + gained / 2);
    const bfEnd = r1(Math.max(targetBf[0], (1 - (leanNow + gained) / toKg) * 100));
    phases.push({
      kind: "recomp",
      weeks,
      fromKg: r1(kg),
      toKg: r1(toKg),
      bfEnd,
      title: "Lose fat and build muscle",
      detail: "Eat a little under maintenance and lift 3+ days a week. Weight moves slowly; your shape changes.",
    });
    kg = toKg;
    bfNow = bfEnd;
    muscle = Math.max(0, muscle - gained);
  }

  // 3) Build muscle when the look needs more of it (or when underweight).
  if ((goal.muscle > 0 && muscle > 0.4) || underweight) {
    const perWeek = MUSCLE_PER_MONTH[sex][experience] / 4.35;
    const gainKg = Math.min(kg * GAIN_RATE[pace], perWeek * GAIN_PER_MUSCLE[pace]);
    const want = underweight ? Math.max(muscle, minHealthy - kg + 1) : muscle;
    let weeks = Math.min(MAX_PHASE_WEEKS, Math.max(8, Math.ceil(want / Math.max(perWeek, 0.02))));
    // Stop at the top of the goal range rather than drift above it.
    const room = Math.max(high, minHealthy + 1) - kg;
    if (!underweight && room > 0) weeks = Math.min(weeks, Math.max(8, Math.ceil(room / gainKg)));
    const toKg = kg + weeks * gainKg;
    const lean = kg * (1 - bfNow / 100) + Math.min(want, weeks * perWeek);
    phases.push({
      kind: "gain",
      weeks,
      fromKg: r1(kg),
      toKg: r1(toKg),
      bfEnd: r1(clamp((1 - lean / toKg) * 100, floor, 60)),
      title: "Build muscle",
      detail: `A small surplus, about ${r1(gainKg * 4.35)} kg a month, with progressive lifting.`,
    });
    if (want - weeks * perWeek > 1)
      notes.push("Building muscle takes time: after this phase, a short fat-loss phase and another round of building get you the rest of the way.");
  }

  // 4) Already there.
  if (!phases.length) {
    phases.push({
      kind: "maintain",
      weeks: 12,
      fromKg: r1(w),
      toKg: r1(w),
      bfEnd: r1(bf),
      title: "Keep it",
      detail: "You're in the range for this look. Eat at maintenance and keep training to hold it.",
    });
  }

  return {
    goal,
    targetBf,
    target: { low: r1(Math.min(low, high)), mid: r1(mid), high: r1(Math.max(low, high)) },
    leanNow: r1(leanNow),
    leanTarget: r1(leanTarget),
    phases,
    totalWeeks: phases.reduce((s, p) => s + p.weeks, 0),
    notes,
  };
}

/**
 * The profile goal for the current phase: its end weight and length, so the
 * existing calorie maths (computeTargets) sets the right deficit or surplus.
 * A recomposition aims a little under maintenance.
 */
export function phaseGoal(phase: Phase): { goalWeight: number; goalDays: number } {
  if (phase.kind === "recomp") return { goalWeight: r1(phase.fromKg - (200 * phase.weeks * 7) / 7700), goalDays: phase.weeks * 7 };
  if (phase.kind === "maintain") return { goalWeight: phase.fromKg, goalDays: 84 };
  return { goalWeight: phase.toKg, goalDays: phase.weeks * 7 };
}

/** Clean a saved physique (from sync); null when unusable. */
export function cleanPhysique(v: unknown): Physique | undefined {
  if (!v || typeof v !== "object") return undefined;
  const p = v as Partial<Physique>;
  if (!GOALS.some((g) => g.key === p.goal)) return undefined;
  const bodyFat = Number(p.bodyFat);
  if (!(bodyFat >= 3 && bodyFat <= 70)) return undefined;
  return {
    goal: p.goal as BodyGoal,
    bodyFat: r1(bodyFat),
    bfSource: p.bfSource === "estimated" || p.bfSource === "measured" ? p.bfSource : "picked",
    experience: EXPERIENCE.some((e) => e.key === p.experience) ? (p.experience as Experience) : "new",
    pace: PACES.some((x) => x.key === p.pace) ? (p.pace as Pace) : "steady",
    setOn: typeof p.setOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.setOn) ? p.setOn : "",
    ...(Number(p.startKg) >= 20 && Number(p.startKg) <= 400 ? { startKg: r1(Number(p.startKg)) } : {}),
  };
}

/**
 * Body fat today: a recent measured value if there is one, else the value at
 * the start carried forward assuming lean mass stayed the same (a fair guess
 * over weeks; lifting makes it slightly pessimistic, which is the safe side).
 */
export function currentBodyFat(p: Physique, weightKg: number, measured?: { date: string; value: number } | null, today = "") {
  if (measured && measured.value >= 3 && measured.value <= 70 && (!today || measured.date >= dateKey(addDays(fromKey(today), -45)))) return measured.value;
  if (!p.startKg || !weightKg) return p.bodyFat;
  const lean = p.startKg * (1 - p.bodyFat / 100);
  return r1(clamp((1 - lean / weightKg) * 100, 4, 60));
}
