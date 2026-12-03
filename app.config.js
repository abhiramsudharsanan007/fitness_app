// Extends app.json. When the web build is served from a sub-folder (GitHub
// Pages serves this repo at /fitness_app), every route and file needs that
// prefix: scripts/deploy-pages.js sets EXPO_PUBLIC_BASE_URL for it.
module.exports = ({ config }) => {
  const base = process.env.EXPO_PUBLIC_BASE_URL;
  if (!base) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl: base } };
};
