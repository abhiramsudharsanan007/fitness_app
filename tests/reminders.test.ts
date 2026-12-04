import { describe, expect, it } from "vitest";

import { msUntil, reminderPlan } from "@/lib/reminders-plan";

const meds = [
  { id: "a", name: "Vitamin D3" },
  { id: "b", name: "Omega-3" },
  { id: "c", name: "Iron" },
  { id: "d", name: "B12" },
];

describe("reminder plan", () => {
  it("plans nothing until something is switched on", () => {
    expect(reminderPlan(undefined, meds)).toEqual([]);
    expect(reminderPlan({}, meds)).toEqual([]);
  });

  it("schedules each reminder at its time, water every two hours", () => {
    const p = reminderPlan({ checkin: "07:30", bedtime: "22:45", water: true }, []);
    expect(p.find((r) => r.id === "checkin")).toMatchObject({ hour: 7, minute: 30 });
    expect(p.find((r) => r.id === "bedtime")).toMatchObject({ hour: 22, minute: 45 });
    expect(p.filter((r) => r.id.startsWith("water")).map((r) => r.hour)).toEqual([10, 12, 14, 16, 18, 20]);
  });

  it("names the medicines, and skips the reminder when there are none", () => {
    expect(reminderPlan({ meds: "09:00" }, meds)[0].body).toBe("Time for Vitamin D3, Omega-3 and 2 more. Tick them off in Zenith.");
    expect(reminderPlan({ meds: "09:00" }, [])).toEqual([]);
    expect(reminderPlan({ checkin: "25:00" }, [])).toEqual([]);
  });

  it("counts the time to the next occurrence, tomorrow if it has passed", () => {
    const now = new Date(2026, 11, 4, 9, 0);
    expect(msUntil(now, 9, 30)).toBe(30 * 60_000);
    expect(msUntil(now, 8, 0)).toBe(23 * 3_600_000);
  });
});
