import { describe, expect, it } from "vitest";

import { detectIntent } from "@/lib/chat-intent";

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
