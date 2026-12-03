# FITNESS app: project context

## About me
- Abhiram, ServiceNow developer (ITSM) at NSE, Mumbai.
- Main goal with this project: **learn Linux, servers, Docker and later Kubernetes** hands-on, for my resume.
- Explain what you do and why. For server setup (SSH, firewall, Nginx, DNS, SSL), guide me and let me type the commands myself; help debug when something fails. You can do more of the heavy lifting on app code.

## Product vision (decided 2026-12-03)
- A health & fitness hub in the spirit of Samsung Health / Apple Health, plus extra AI features (coach, food logging from text/photos, goal planning).
- **Website first** (hosted on Oracle); the same Expo codebase can become an Android app later.
- **Out of scope:** anything that needs phone sensors or external devices (automatic steps, heart rate, sleep tracking, wearables). Users enter data manually; AI fills gaps.
- Quality bar: senior-level UI/UX and engineering in every area.

## What the app is
- Expo / React Native app (Expo SDK 54, expo-router, TypeScript, Zustand for state). Builds for web (`web.output: "static"`) and Android/iOS.
- Backend: Node.js/Express in `backend/server.js` (run with `npm run api`).
- **All AI and third-party API calls go through the backend.** The app must never contain API keys. Frontend calls go via `lib/api.ts`.
- AI layer: `backend/lib/ai.js`. Primary Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`; 2.5 models are retired for new users), optional free Groq fallback (`GROQ_API_KEY`, `GROQ_MODEL`). Keep `maxTokens` small; do maths (BMI/BMR/TDEE) locally, not with APIs.
- Free data integrations (no AI tokens): Open Food Facts (barcode via product API, name search via search.openfoodfacts.org), USDA FoodData Central (`USDA_API_KEY`, falls back to `DEMO_KEY`), ~100 built-in foods in `lib/foods.ts`. Samsung Health and Apple Health come in as on-device export imports (`lib/importers/`); live sync waits for Health Connect in the Android app.
- Meal ideas (`lib/meals.ts`, `components/food/MealIdeas.tsx`): local, no AI. About 60 meal combinations, filtered by the user's food preferences (diet, meats, cuisines), sized to the calories and protein left today. The coach also gets the diet.
- Barcode scanning: native BarcodeDetector where available, else ZXing (`@zxing/browser`) on web; `expo-camera` on Android/iOS.
- Secrets live in `backend/.env` (template: `backend/.env.example`). Never print them, and never commit `.env` to Git.
- Useful scripts: `npm run typecheck`, `npm test` (vitest unit tests in `tests/`), `npm run build:web`, `npm run lint`.

## Hosting plan (decided)
- **Server:** Oracle Cloud Always Free, Ubuntu VM.
  - Prefer an Arm Ampere A1 VM; fall back to the AMD micro VM if Arm capacity is unavailable.
  - Home region: Mumbai or Hyderabad (can't be changed later).
  - Note: Oracle reportedly cut the free A1 allowance in 2026 (possibly 2 OCPU / 12 GB instead of 4 / 24). Check the actual limits in the console.
  - Set a small budget alert so nothing silently leaves the free tier.
- **Domain:** DuckDNS free subdomain (`<name>.duckdns.org`) pointed at the VM's public IP.
- **HTTPS:** Let's Encrypt (certbot with Nginx, or Caddy later).
- **Firewall gotcha:** ports 80/443 must be opened in BOTH Oracle's security list AND the VM's own iptables.

## Roadmap (one new thing at a time)
1. Create the Oracle VM, SSH in with a key, learn basic Linux commands.
2. Install Nginx, serve the app's static web build, add DuckDNS + HTTPS.
3. Run the Node backend on the server behind Nginx (reverse proxy), with `.env` on the server.
4. Move everything into Docker + Docker Compose (web, API, and a database if needed).
5. Later: k3s (lightweight Kubernetes) on the Arm VM.
- After this, the same setup will host my next project, OpsLens (mini Discovery + AI incident triage feeding a ServiceNow CMDB).

## Database (decided 2026-12-03)
- **Supabase** (Postgres + Auth) replaces the current MongoDB + hand-made JWT login. Free tier: 500 MB DB, 1 GB storage; pauses when inactive.
- Optional later learning step: self-hosted Postgres in Docker on the Oracle VM.

## App rework phases
1. ✅ Foundation: moved out of OneDrive, Git, keys out of the frontend, template leftovers removed.
2. Data + auth on Supabase (profiles, workouts, sets, food logs, body metrics, daily summaries), session persistence.
3. Backend: purpose-built AI endpoints with server-side prompts (replace the temporary `/api/ai/generate`), validation, rate limits.
4. UI rebuild: design system, then each screen rebuilt from small components, responsive on phone + desktop.
5. Ship: web build + PWA on Oracle (see roadmap above).

## Housekeeping
- Project lives at `C:\Users\abhir\projects\FITNESS` (moved out of OneDrive on 2026-12-03; the old OneDrive copy is only a backup).
- GitHub account: abhiramsudharsanan007 (backup/remote).
- Keep this file updated when we make new decisions.
