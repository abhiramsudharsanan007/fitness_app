// Publishes the web app to the "zenith" project on Vercel.
//   npm run deploy:vercel
// The build happens here and only the finished files are uploaded, so no .env
// ever leaves this computer. Vercel passes /api/* on to our own server, which
// keeps the AI keys; to the browser it's all one site, so no CORS is needed.
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const API = "https://zenith-fit.duckdns.org";
const root = path.join(__dirname, "..");
const out = path.join(root, "dist-vercel");
const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", cwd: root, ...opts });

// Keep the link to the Vercel project, replace everything else.
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f !== ".vercel") fs.rmSync(path.join(out, f), { recursive: true, force: true });
run("npx expo export --platform web --output-dir dist-web-vercel", { env: { ...process.env, EXPO_PUBLIC_API_URL: "same-origin" }, timeout: 240_000 });
fs.cpSync(path.join(root, "dist-web-vercel"), out, { recursive: true });
fs.rmSync(path.join(root, "dist-web-vercel"), { recursive: true, force: true });

fs.writeFileSync(path.join(out, "vercel.json"), JSON.stringify({
  framework: null,
  buildCommand: null,
  installCommand: null,
  outputDirectory: ".",
  cleanUrls: true,
  rewrites: [
    { source: "/api/:path*", destination: `${API}/api/:path*` },
    // Dynamic screens (/metric/sleep): the app's own router takes over.
    { source: "/((?!api/|_expo/|assets/).*)", destination: "/" },
  ],
  headers: [
    { source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ] },
    { source: "/_expo/static/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
  ],
}, null, 2));

if (!process.argv.includes("--build-only")) run("npx --yes vercel deploy --prod --yes", { cwd: out });
