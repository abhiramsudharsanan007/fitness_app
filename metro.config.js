// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// zustand's ESM build (used by its middleware) contains `import.meta`, which
// Metro's web bundle can't run. Prefer CommonJS builds so it resolves the
// compatible version instead.
config.resolver.unstable_conditionNames = ["browser", "require", "react-native"];

module.exports = config;
