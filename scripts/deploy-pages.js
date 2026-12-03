// Publishes the web app to GitHub Pages: https://<user>.github.io/<repo>/
//
//   npm run deploy:pages
//
// 1. Builds the static web app for the /<repo> sub-folder into dist-pages/.
// 2. Pushes that folder, on its own, to the repo's gh-pages branch (your
//    source code and main branch are not touched).
// GitHub then serves the branch (Settings → Pages → Deploy from a branch →
// gh-pages, / (root)).
//
// Pages only serves files, so the preview has no backend: sign-in, sync and
// the demo work (Supabase is called straight from the browser), while AI,
// food search and scanning say they need the server. Set EXPO_PUBLIC_API_URL
// to a real server address (e.g. https://yourname.duckdns.org) to turn them on.
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const out = path.join(root, "dist-pages");
const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", cwd: root, ...opts });
const read = (cmd) => execSync(cmd, { cwd: root, encoding: "utf8" }).trim();

const remote = read("git remote get-url origin");
const repo = remote.replace(/\.git$/, "").split("/").pop();
const base = `/${repo}`;

console.log(`\nBuilding for ${base} ...\n`);
fs.rmSync(out, { recursive: true, force: true });
run(`npx expo export --platform web --output-dir dist-pages --clear`, {
  env: { ...process.env, EXPO_PUBLIC_BASE_URL: base, EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL || "none" },
});

// GitHub Pages runs Jekyll by default, which drops folders starting with "_"
// (like _expo, where the scripts are). This file turns Jekyll off.
fs.writeFileSync(path.join(out, ".nojekyll"), "");
// Unknown addresses get the app's own "not found" page.
const notFound = path.join(out, "+not-found.html");
fs.copyFileSync(fs.existsSync(notFound) ? notFound : path.join(out, "index.html"), path.join(out, "404.html"));

console.log("\nPublishing to the gh-pages branch ...\n");
const git = (args) => run(`git ${args}`, { cwd: out });
git("init --quiet");
git("checkout --quiet -b gh-pages");
git("add -A");
git(`commit --quiet -m "Deploy web app (${new Date().toISOString().slice(0, 16)})"`);
git(`push --force "${remote}" gh-pages`);

const user = remote.split("/").slice(-2, -1)[0];
console.log(`\nDone. Live in a minute or two at https://${user}.github.io${base}/\n`);
