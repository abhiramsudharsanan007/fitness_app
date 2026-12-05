import { describe, expect, it } from "vitest";

import { detectIntent } from "@/lib/chat-intent";
import { parseLifts } from "@/lib/chat-workout";

describe("detectIntent", () => {
  it("reads water", () => {
    expect(detectIntent("drank 500 ml water")).toEqual({ kind: "water", ml: 500 });
    expect(detectIntent("2 glasses of water")).toEqual({ kind: "water", ml: 500 });
    expect(detectIntent("had 1.5 l water today")).toEqual({ kind: "water", ml: 1500 });
    expect(detectIntent("drank a bottle of water")).toEqual({ kind: "water", ml: 500 });
  });
  it("reads weight in kg or lb", () => {
    expect(detectIntent("weighed 78.4 kg")).toEqual({ kind: "weight", kg: 78.4 });
    expect(detectIntent("my weight today 172 lb")).toEqual({ kind: "weight", kg: 78 });
    expect(detectIntent("weight is 80")).toEqual({ kind: "weight", kg: 80 });
  });
  it("reads steps and sleep", () => {
    expect(detectIntent("walked 6,500 steps")).toEqual({ kind: "steps", steps: 6500 });
    expect(detectIntent("did 8k steps")).toEqual({ kind: "steps", steps: 8000 });
    expect(detectIntent("slept 7.5 hours")).toEqual({ kind: "sleep", hours: 7.5 });
  });
  it("reads meals, with the meal when named", () => {
    expect(detectIntent("had 2 idli and sambar for breakfast")).toEqual({ kind: "food", text: "2 idli and sambar", meal: "breakfast" });
    expect(detectIntent("I just ate a chicken biryani")).toEqual({ kind: "food", text: "a chicken biryani", meal: null });
    expect(detectIntent("For lunch: dal, rice and curd")).toEqual({ kind: "food", text: "dal, rice and curd", meal: "lunch" });
    expect(detectIntent("had idli and a glass of water")?.kind).toBe("food");
  });
  it("leaves questions and chat to the coach", () => {
    expect(detectIntent("What should I eat for dinner?")).toBeNull();
    expect(detectIntent("how much water should I drink")).toBeNull();
    expect(detectIntent("Plan a 45-minute upper-body workout")).toBeNull();
    expect(detectIntent("I feel tired today")).toBeNull();
    expect(detectIntent("had")).toBeNull();
  });
});

describe("detectIntent questions starting with did", () => {
  it("treats 'did I …' as a question", () => {
    expect(detectIntent("did I hit my protein today")).toBeNull();
  });
});

describe("training in the chat", () => {
  it("reads lifts with sets, reps and weight", () => {
    expect(detectIntent("bench press 3x10 at 60 kg, squats 5x5 100kg")).toEqual({
      kind: "workout",
      lifts: [
        { name: "Bench press", sets: 3, reps: 10, kg: 60 },
        { name: "Squats", sets: 5, reps: 5, kg: 100 },
      ],
      activity: null,
    });
    expect(detectIntent("did 3 sets of 12 pull ups")).toMatchObject({ kind: "workout", lifts: [{ name: "Pull ups", sets: 3, reps: 12, kg: 0 }] });
    expect(detectIntent("Did bench press 4 sets of 8 reps with 70kg and deadlift 3x5 120 kg")).toMatchObject({
      lifts: [
        { name: "Bench press", sets: 4, reps: 8, kg: 70 },
        { name: "Deadlift", sets: 3, reps: 5, kg: 120 },
      ],
    });
  });
  it("reads activities with their minutes", () => {
    expect(detectIntent("ran 30 min")).toEqual({ kind: "workout", lifts: [], activity: { minutes: 30, label: "Running" } });
    expect(detectIntent("went to the gym for an hour")).toMatchObject({ activity: { minutes: 60, label: null } });
    expect(detectIntent("45 minutes of yoga")).toMatchObject({ activity: { minutes: 45, label: "Yoga" } });
    // Steps still win over a walk.
    expect(detectIntent("walked 6000 steps")).toEqual({ kind: "steps", steps: 6000 });
  });
  it("reads a workout the coach wrote", () => {
    const reply = "Try this:\n1. Bench Press: 3 x 8-10\n2. Bent-over Row – 3 sets of 10\n- Overhead Press 3x8 @ 30 kg\nRest 90 seconds between sets.";
    expect(parseLifts(reply)).toEqual([
      { name: "Bench press", sets: 3, reps: 8, kg: 0 },
      { name: "Bent-over row", sets: 3, reps: 10, kg: 0 },
      { name: "Overhead press", sets: 3, reps: 8, kg: 30 },
    ]);
  });
});

describe("logging from the chat in other words", () => {
  it("knows 'add it to my tracker' refers to the last suggestion", () => {
    for (const m of ["add it to my tracker", "add to tracker", "log it", "Can you add this to my food tracker?", "save that"]) {
      expect(detectIntent(m)).toEqual({ kind: "refer" });
    }
  });
  it("reads more ways of naming a meal", () => {
    expect(detectIntent("add 2 eggs and toast to my tracker")).toEqual({ kind: "food", text: "2 eggs and toast", meal: null });
    expect(detectIntent("my lunch was rajma chawal")).toEqual({ kind: "food", text: "rajma chawal", meal: "lunch" });
    expect(detectIntent("today I had poha for breakfast")).toEqual({ kind: "food", text: "poha", meal: "breakfast" });
    expect(detectIntent("breakfast: 2 dosa")).toEqual({ kind: "food", text: "2 dosa", meal: "breakfast" });
  });
});
