// Stand-in for react-native in unit tests (see vitest.config.ts).
export const Platform = { OS: "web", select: <T>(o: { web?: T; default?: T }) => o.web ?? o.default };
export type TextStyle = Record<string, unknown>;
