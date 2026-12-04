// Dates are stored as LOCAL "YYYY-MM-DD" keys. (toISOString() is UTC, which
// in India would file anything logged before 5:30 am under the previous day.)

const pad = (n: number) => String(n).padStart(2, "0");

export const dateKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayKey = () => dateKey();

export const fromKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/** Keys for the last `n` days, oldest first, ending today. */
export const lastNDays = (n: number) =>
  Array.from({ length: n }, (_, i) => dateKey(addDays(new Date(), i - (n - 1))));

export const timeNow = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const longDate = (d: Date = new Date()) =>
  d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

export const shortDay = (key: string) =>
  fromKey(key).toLocaleDateString(undefined, { weekday: "narrow" });

export const relativeDay = (key: string) => {
  if (key === todayKey()) return "Today";
  if (key === dateKey(addDays(new Date(), -1))) return "Yesterday";
  return fromKey(key).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};

export const greeting = (d: Date = new Date()) => {
  const h = d.getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

export const formatDuration = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

/** A length of time for reading, not a running clock: "43 min", "1 h 5 min". */
export const formatLength = (sec: number) => {
  const total = Math.max(0, Math.round(sec / 60));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};

/** " in 1 h 5 min" for a training total, or "" when it's too short to be worth showing. */
export const trainingTime = (min: number) => (min >= 5 ? ` in ${formatLength(min * 60)}` : "");

export const formatNumber = (n: number, digits = 0) =>
  n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 });

const TIME = /^([01]?\d|2[0-3])[:.]?([0-5]\d)$/;
/** "23:15" from "2315", "23.15" or "23:15"; null if it isn't a time. */
export function parseTime(t: string): string | null {
  const m = TIME.exec(t.trim());
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
}
/** Hours from bed to waking, across midnight, to the nearest quarter. */
export function hoursBetween(bed: string, wake: string): number {
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const diff = (mins(wake) - mins(bed) + 24 * 60) % (24 * 60);
  return Math.round((diff / 60) * 4) / 4;
}

/** Whole days from one YYYY-MM-DD key to another (negative if b is earlier). */
export const daysBetween = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);
