import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "web" } }));
vi.mock("expo-constants", () => ({ default: {} }));

import { getApiBaseUrl } from "@/constants/api";

const at = (href: string) => vi.stubGlobal("window", { location: new URL(href) });

describe("where the website sends AI requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses the site's own address on a published (https) site, even without a setting", () => {
    vi.stubEnv("EXPO_PUBLIC_API_URL", "");
    at("https://zenith.example/food");
    expect(getApiBaseUrl()).toBe("");
  });

  it("uses port 3000 during development", () => {
    vi.stubEnv("EXPO_PUBLIC_API_URL", "");
    at("http://localhost:8081/");
    expect(getApiBaseUrl()).toBe("http://localhost:3000");
  });

  it("follows the setting", () => {
    at("https://zenith.example/");
    vi.stubEnv("EXPO_PUBLIC_API_URL", "same-origin");
    expect(getApiBaseUrl()).toBe("");
    vi.stubEnv("EXPO_PUBLIC_API_URL", "https://api.example/");
    expect(getApiBaseUrl()).toBe("https://api.example");
  });
});
