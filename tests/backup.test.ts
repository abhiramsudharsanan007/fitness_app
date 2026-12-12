import { expect, test, vi } from "vitest";

import { makeBackup, readBackup, restoreBackup } from "@/lib/backup";
import { defaultPrefs } from "@/lib/meals";
import { useStore } from "@/lib/store";

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));

test("a backup restores the plan, health profile and food preferences", () => {
  const before = useStore.getState();
  const plan = { week: { 0: { title: "Push day", exercises: [{ name: "Pushups", sets: 3, reps: "10" }] } }, dates: {}, done: {} };
  const health = { ...before.health, meds: [{ id: "m", name: "Reminder", dose: "1 tablet", when: "Morning" }] };
  const foodPrefs = defaultPrefs("veg");
  try {
    useStore.setState({ plan, health, foodPrefs });
    const input = readBackup(JSON.stringify(makeBackup()));
    useStore.setState({ plan: before.plan, health: before.health, foodPrefs: null });
    expect(input.summary.includesPreferences).toBe(true);
    restoreBackup(input.backup);
    expect(useStore.getState().plan).toEqual(plan);
    expect(useStore.getState().health.meds.map((med) => med.name)).toEqual(["Reminder"]);
    expect(useStore.getState().foodPrefs).toEqual(foodPrefs);
  } finally {
    useStore.setState(before);
  }
});

test("older backups preserve fields they did not export and malformed files fail before restore", () => {
  const before = useStore.getState();
  const foodPrefs = defaultPrefs("veg");
  try {
    useStore.setState({ foodPrefs });
    const input = readBackup(JSON.stringify({ app: "fitness-hub", version: 1, data: { meals: [] } }));
    expect(input.summary.includesPreferences).toBe(false);
    restoreBackup(input.backup);
    expect(useStore.getState().foodPrefs).toEqual(foodPrefs);
    expect(() => readBackup('{"app":"fitness-hub","version":2,"data":null}')).toThrow();
    expect(() => readBackup('{"app":"fitness-hub","version":2,"data":{"meals":{}}}')).toThrow();
  } finally {
    useStore.setState(before);
  }
});
