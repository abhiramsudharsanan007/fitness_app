// Builds the website for a host where the API is on the site's own address (/api).
//   npm run build:site            -> dist-server/ (our own server)
//   npm run build:site -- <dir>   -> another folder (deploy-vercel.js uses this)
// Always clears Expo's cache: a cached file keeps the EXPO_PUBLIC_ values of the
// build that made it, which once put the development address on the live site.
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

function buildSite(dir = "dist-server") {
  execSync(`npx expo export --platform web --output-dir ${dir} --clear`, {
    stdio: "inherit",
    cwd: root,
    env: { ...process.env, EXPO_PUBLIC_API_URL: "same-origin" },
    timeout: 480_000,
  });
  const js = path.join(root, dir, "_expo", "static", "js", "web");
  const ok = fs.readdirSync(js).some((f) => f.endsWith(".js") && /getApiBaseUrl=function\(\)\{return""\}/.test(fs.readFileSync(path.join(js, f), "utf8")));
  if (!ok) throw new Error(`${dir} doesn't send AI requests to the site's own address. Not safe to publish.`);
  console.log(`${dir}: AI requests go to the site's own address.`);
}

module.exports = { buildSite };
if (require.main === module) buildSite(process.argv[2]);
