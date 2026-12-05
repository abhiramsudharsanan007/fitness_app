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

## Brand and look (decided 2026-12-04)
- Name **Zenith**, tagline **"Strength & Track 360"** (`constants/brand.ts`; also in `app.json`, `public/manifest.webmanifest`, `app/+html.tsx`).
- Logo: two rising chevrons, a sun at the apex and an orbit ring (the 360), on the dusk gradient. `components/ui/Brand.tsx` draws it in the app; `node scripts/make-icons.js <folder with @resvg/resvg-js>` renders every PNG icon. Keep the two in step.
- "Dusk" design: indigo-to-aubergine gradient page, rounded tiles, Manrope as the only typeface (`font()` in `constants/theme.ts`; web loads `public/fonts/manrope-var-latin.woff2`): headlines and big numbers ExtraBold 800, reading text Medium 500 (Regular looked thin on dusk); big text grows at most 1.15× with the phone's font size, other text 1.4×. Screens fade content under the status bar (`StatusScrim` in `Layout.tsx`); the account sheet is grouped settings panels with tinted icons under a gradient profile card, floating pill tab bar with a "+" Quick add on phones. Main buttons, the "+" and the avatar use the brand gradient (`GRADIENT`, `components/ui/GradientFill.tsx`) with white text; lavender "Iris" (`c.primary`) is for links and selected states. Segmented controls are a track with a raised thumb; settings-style lists sit on `c.raised` panels. Chart colours (`DATA`) are soft dusk tones; the activity rings use the brighter `RING` colours. Hero cards (Insight, the Trends summary, the user's chat bubbles) sit on the brand gradient with a soft "sun" circle in a corner. Panels inside cards use `c.raised`, never `c.canvas`. After adding icons, run `node scripts/make-icon-font.js`.

## What the app is
- Expo / React Native app (Expo SDK 54, expo-router, TypeScript, Zustand for state). Builds for web (`web.output: "static"`) and Android/iOS.
- Backend: Node.js/Express in `backend/server.js` (run with `npm run api`).
- **All AI and third-party API calls go through the backend.** The app must never contain API keys. Frontend calls go via `lib/api.ts`.
  - The one exception is Supabase's **publishable** key (`EXPO_PUBLIC_SUPABASE_KEY` in the root `.env`): it is public by design, because row-level security lets each signed-in user reach only their own rows. The secret/service_role key must never be in the app or in Git.
- AI layer: `backend/lib/ai.js`. Primary Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`; 2.5 models are retired for new users), optional free Groq fallback (`GROQ_API_KEY`, `GROQ_MODEL`). Keep `maxTokens` small; do maths (BMI/BMR/TDEE) locally, not with APIs.
- Free data integrations (no AI tokens): Open Food Facts (barcode via product API, name search via search.openfoodfacts.org), USDA FoodData Central (`USDA_API_KEY`, falls back to `DEMO_KEY`), ~100 built-in foods in `lib/foods.ts`. Samsung Health and Apple Health come in as on-device export imports (`lib/importers/`).
- Health Connect (decided 2026-12-04): live sync with Samsung Health etc. in the **Android app only**. `lib/health-connect.android.ts` reads it (`react-native-health-connect`, pinned to 4.1.3 because 4.1.4–5.0.0 were six releases in one day); `lib/health-connect.ts` is the web/iOS stand-in, keep the two in step. Records become days in `lib/health-connect-map.ts` (tested), saved by `lib/health-sync.ts` through `importData` with source "Health Connect" (typed values win). Reads the last 30 days on connect, once a day and on "Update now" (`fullAt`; Samsung Health writes older days late), otherwise the last 3+ days; on app resume (5-min gap) and in the background every ~30 min (`lib/health-background.android.ts`, only if background reading was allowed). APK: `npx eas-cli build -p android --profile preview`; `eas.json` carries the public Supabase URL/key because EAS doesn't upload the ignored `.env`, and `EXPO_PUBLIC_API_URL=https://zenith-fit.duckdns.org` (the hosted server). minSdk 26.
- Meal ideas (`lib/meals.ts`, `components/food/MealIdeas.tsx`): local, no AI. About 60 meal combinations, filtered by the user's food preferences (diet, meats, cuisines), sized to the calories and protein left today. The coach also gets the diet.
- Barcode scanning: native BarcodeDetector where available, else ZXing (`@zxing/browser`) on web; `expo-camera` on Android/iOS.
- Secrets live in `backend/.env` (template: `backend/.env.example`). Never print them, and never commit `.env` to Git.
- Accessibility (2026-12-04): `e2e/a11y.spec.ts` runs axe-core (WCAG 2 A/AA) on every main screen in light and dark mode and fails on any violation. Light-mode `inkMuted`/`inkSubtle` were darkened to pass 4.5:1; tags use darker text in light mode; big coloured numbers go through `readableOnLight()` (`constants/theme.ts`). React Native Web doesn't turn `accessibilityState.checked` into `aria-checked`, so radios and checkboxes pass `aria-checked` too; meters, chart bars and dot strips carry a role and label.
- Web screens load on demand in production builds only (`asyncRoutes: { web: "production" }` in the expo-router plugin, `app.json`; the dev server bundles everything at start): first load ~760 KB gzipped instead of ~850 KB. E2E tests must wait for content before counting or auditing.
- Useful scripts: `npm run typecheck`, `npm test` (vitest unit tests in `tests/`), `npm run build:web`, `npm run lint`, `npm run e2e` (Playwright tests in `e2e/` against the built `dist/` in demo mode, served by `scripts/serve-dist.js`; locally they drive the installed Edge). CI (`.github/workflows/ci.yml`) runs all of them on every push and PR.
- Keyboard (Android is edge to edge, the window doesn't shrink): `KEYBOARD_BEHAVIOR` (`hooks/use-keyboard.ts`, "padding" on both phones) on `Screen`, `Sheet`, the Coach chat, sign-in and setup; the floating tab bar hides while typing (`useKeyboardShown`). Text inputs never set `lineHeight` (Android clips). Password fields have a show/hide eye and draw their dots in the system font on Android.
- Units: everything is stored metric. Body weight can be shown and entered in lb (`settings.weightUnit`, helpers in `lib/units.ts`); lifting weights are still kg only.
- Public preview (decided 2026-12-03): GitHub Pages at https://abhiramsudharsanan007.github.io/fitness_app/, published with `npm run deploy:pages` (builds for the `/fitness_app` sub-path via `EXPO_PUBLIC_BASE_URL` + `app.config.js`, force-pushes `dist-pages/` to the `gh-pages` branch). Frontend only: `EXPO_PUBLIC_API_URL=none` makes AI/food search/scanning explain they need the server. Demo mode ("Explore with sample data", `lib/demo.ts`) works there with no account. The real home stays the Oracle VM.

- Body goal (Phase 1 of the "personal assistant" plan, 2026-12-04): setup is 4 screens (you, your body now, the look you're aiming for, your path). `lib/physique.ts` (tested) turns a look (Lean, Athletic, Muscular, Toned, Strong, Healthier) plus body fat (picked from figures, typed, or estimated from BMI) into a goal-weight range from lean mass and phases (lose fat / recomposition / build muscle / keep it), with pace and lifting experience; safety: never below BMI 18.5, no cut when underweight, gentle pace under 18, natural FFMI ceiling. The first phase's end weight and length become `profile.goalWeight/goalDays`, so `computeTargets` is unchanged. Saved as `health.physique` (no migration; cleaned by `cleanPhysique`). One parametric SVG figure (`components/goal/BodyFigure.tsx`, fat/muscle 0–1, male/female, glides between shapes) draws every picture; pickers and the path view in `components/goal/GoalParts.tsx`; the Progress → Body card and change sheet in `components/goal/GoalCard.tsx`. "I'd rather set a goal weight" keeps the old flow. Next phases: training plan from the goal, morning plan + weekly check-in, progress photos (device only), meal plan, stall detection.

- Help and chat logging (2026-12-04): Help screen `/help` (`app/help.tsx`, topics in `lib/help.ts`, `?topic=` opens one; "Help and how it works" in the account menu; `HelpLink` component for "How this works" links). Keep `lib/help.ts` in step with features. Coach chat logs by message: `lib/chat-intent.ts` (tested) reads water/weight/steps/sleep on the device and sends meals ("had 2 idli for breakfast") to `/api/food/parse`; the reply carries a `ChatAction` card (`components/coach/LogCard.tsx`) that saves only on tap, with Undo. Training is read on the device too (`lib/chat-workout.ts`, tested): "bench press 3x10 at 60 kg, squats 5x5 100kg" logs a finished workout (`addWorkout`), "ran 30 min" adds `activeMinutes`. "Add it to my tracker" (`refer` intent) logs the coach's last suggestion: lifts in its reply become a workout card (Log as done / Start in Train), otherwise the reply goes to the food reader. Questions always go to the coach.

- Workout planner (2026-12-04): Train → "Plan your week" (`components/train/Planner.tsx`, sheets in `PlanSheets.tsx`). `lib/plan.ts` (tested): a repeating week (Monday = 0) plus one-off dates that win, hand ticks in `done`, finished workouts tick exercises by name (those boxes are locked), day status/adherence, `suggestWeek` (local, by days/equipment/goal/experience), `cleanPlan`. Saved as `profiles.plan` JSONB (migration `20261204200000_profile_plan.sql`), synced like routines. "Ask the coach" calls `POST /api/coach/plan` (AI limit `plan`, the server cleans and completes the 7 days). "Start this workout" fills a workout with the unticked exercises (`startPlanned`). Help topic `plan`. Today's "Today's training" tile (`components/today/PlanTile.tsx`, TileKey `plan`, hidden until a plan exists) shows and starts today's session; a workout on a rest/unplanned day is status `extra` (not scored). The demo plan is built from the sample workouts (`demoPlan` in `lib/demo.ts`). Next: meal planner on Eat.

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
- **Supabase** (Postgres + Auth) replaced MongoDB and the hand-made JWT login. Free tier: 500 MB DB, 1 GB storage; pauses when inactive.
  - Project `fitness`, ref `fxtvjdwwgvomdlynxkpf`, region ap-south-1 (Mumbai).
  - Schema lives in `supabase/migrations/` (profiles incl. saved `routines`, meals, day_logs incl. `mood`/`bed_time`/`wake_time`, weights, workouts; RLS "own rows only" on all). Apply new migrations through the Supabase MCP and keep the file here too.
  - Account deletion is the security-definer RPC `delete_my_account()` (only `authenticated` may run it), so the app never needs the service key.
  - App is local-first: the Zustand store saves on the device; `lib/sync.ts` uploads changed rows and merges other devices' changes (three-way merge in `lib/sync-rows.ts`). Chat and the workout in progress stay on the device.
  - Sign-in: `lib/auth.ts` (Supabase email + password, password reset via emailed link read by `readEmailLink()`). Every place the app runs (localhost:8081, the GitHub Pages URL, the DuckDNS domain) must be in Supabase → Authentication → URL Configuration → Redirect URLs, or email links land on the Site URL. The backend checks the Supabase access token against `/auth/v1/user` (cached 5 min); it needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `backend/.env`.
- Optional later learning step: self-hosted Postgres in Docker on the Oracle VM.

## App rework phases
1. ✅ Foundation: moved out of OneDrive, Git, keys out of the frontend, template leftovers removed.
2. ✅ Data + auth on Supabase (profiles, workouts, food logs, weights, daily logs), session persistence, sync.
3. ✅ Backend: purpose-built AI endpoints (`/api/coach/chat`, `/api/insights/weekly-review`, `/api/food/parse`) with prompts in `backend/lib/prompts.js`, zod validation in `backend/lib/schemas.js`, per-feature AI limits plus a server-wide daily budget in `backend/lib/limits.js`. The app sends only a short numeric summary (`lib/coach.ts`). Routes live in `backend/routes/`.
4. ✅ UI rebuild (done 2026-12-04): design system in `components/ui/` (incl. `Bits.tsx`: Row, Notice, IconBadge, Pill, Dot, Divided, StepList). Screens in `app/(tabs)/` are thin and compose cards from `components/<screen>/` (today, train, trends, body, connections, food, coach). Each card reads the store itself and owns its own edit sheet. Eat's "Log a meal" card (`components/food/MealComposer.tsx`) holds shared state; each way in (describe, photo, scan, review) lives in `components/food/composer/`. The Coach chat lives in `components/coach/` (Chat, Bubble, Composer).
5. Ship: web build + PWA on Oracle (see roadmap above).
- Phase A "less effort" upgrade (done 2026-12-04):
  - Today's Insight is the "next best action" (`lib/insight.ts`, rules in priority order, "Not now" skips to the next one): morning/evening check-in, "your usual" meal in one tap, protein, steps, water, short sleep, streak, nothing logged by midday, workout gap.
  - Usual meals (`lib/usual.ts`): eaten on 3+ days in the last 14, per meal type; shown in the Insight and first in Eat's Quick add.
  - Eat → Search shows recent foods before anything is typed (tap logs the same portion).
  - Check-in sheet (`components/health/CheckIn.tsx`, QuickKind "checkin"): sleep, mood, weight, water in one sheet, asking only for what's missing. In Quick add too.
  - Onboarding is 4 screens since the body goal (activity on screen 1, kg/lb on "your body now").
  - Trends and Body are one "Progress" tab (`app/(tabs)/trends.tsx`, `?view=body`); views in `components/progress/`. `/body` redirects there.
- Phase B "coach and smart target" (done 2026-12-04; free features first: no paid services, local maths before AI):
  - Lifting coach (`lib/overload.ts`, tested): double progression (8–12 reps, then add 2.5 kg, 5 kg for legs, 2 kg for dumbbells; under 8 reps = strength, repeat the reps then add weight), a 10% lighter session after 3 sessions with no progress (not twice in a row), bodyweight +1 rep. New exercises start at the target; repeated workouts and routines show "Use these". Barbell lifts get warm-ups and plates per side (20 kg bar). A set beating the best e1RM gets a trophy.
  - Smart calorie target: trend weight (`lib/trend.ts`, 10% per day smoothing) drawn on Body's weight chart; on-pace line vs the goal; "Update weekly by itself" (`settings.autoTarget`, `lib/target-auto.ts` at startup, max 200 kcal per step, off in demo).
- Phases C–E "health hub, insights, daily habit" (done 2026-12-04; all local, no AI):
  - Data: migration `20261204160000_health_hub.sql` adds `day_logs.extra` (JSONB: bpSys/bpDia, restingHr, glucose + glucoseWhen, spo2, meds taken, soreness, stress, caffeine, alcohol, note) and `profiles.health` (JSONB: meds list, Medical ID, fasting). Types and cleaners in `lib/health-hub.ts`; `cleanExtra`/`cleanHealth` drop unbelievable values before sync.
  - Progress has 3 views: Trends, Body, Health (`?view=health`, `components/progress/HealthView.tsx`, cards in `components/health-hub/`): readiness, alerts ("Worth a look"), vitals, medicines (daily tick), sleep consistency, fasting timer, "what affects what" findings, Medical ID.
  - Maths in `lib/wellness.ts` (tested): `readiness` (needs last night's sleep), `sleepStats`, `findings` (correlations over 30+ days), `alerts` (BP, glucose, resting HR rise, SpO2, sleep debt, fast weight loss). Wording labels readings, never diagnoses.
  - Doctor report `/report` (`app/report.tsx`, numbers from `lib/report.ts`, tested): 30/90 days, prints or saves as PDF in the browser (print CSS via `dataSet`).
  - Check-in also asks soreness and stress (1–5) and, after 17:00, coffee/tea and alcohol counts.
  - Today: tiles arranged by `lib/today-layout.ts` (tested); "Edit Today" hides and reorders them (`settings.tiles`). Readiness, Medicines and Fasting tiles appear once used.
  - Streak freeze: one missed day a week doesn't break the logging streak (`loggingStreak` in `lib/insight.ts`).
  - Undo instead of "are you sure": `lib/undo.ts` + `components/ui/UndoToast.tsx` after deleting a meal, weigh-in, metric entry or workout.
  - The Trends summary has a Share button: on the web a 1080×1350 picture drawn on a canvas (`lib/share-card.ts`, shared as a file or downloaded); in the phone apps the share sheet with text.
  - Tape measurements (waist, hips, chest, arm, thigh, neck, body fat %) live on day logs too; Body's Measurements card shows change over ~30 days, waist-to-height and a US Navy body-fat estimate (`lib/body.ts`, `components/health-hub/Tape.tsx`).
  - Cycle tracking: `period` (flow 1–3) on day logs; `lib/cycle.ts` finds period starts, average cycle/period length, next period and an estimated fertile window (labelled as estimates, not contraception). `components/health-hub/Cycle.tsx`: a 5-week tap calendar in Health (shown for women or once used) and a compact Today tile.
  - Reminders (Progress → Health, `components/health-hub/Reminders.tsx`, `settings.reminders`): morning check-in, medicines (names them), wind-down and water every 2 h. `lib/reminders-plan.ts` (tested) plans them; `lib/reminders.ts` schedules daily local notifications with `expo-notifications` in the phone apps (no server); `lib/reminders.web.ts` uses browser notifications while the tab is open. Off in demo. Adding `expo-notifications` means the next APK build includes it.
  - Day note in the check-in, listed on the doctor report. Form fields announce their label to screen readers (`Field` sets `accessibilityLabel`).
  - Scene tiles (2026-12-04): every Today tile sits on a dusk scene with white text (`components/today/TileArt.tsx`, colours behind text in `ART_BG`). Steps, Food, Sleep and Water move slowly (looping reanimated layers, still with reduced motion); Daily activity, Exercise, Workouts, Weight and Mood are still pictures, so no more than four tiles move at once; empty = a call to action that opens the log sheet. Motion answers actions: numbers, bars and rings glide to new values (`useTween` in `hooks/use-tween.ts`); the rings sweep and tiles settle in once per session (`useFirstShow`).
  - Demo data includes vitals, check-ins, notes, tape measurements, two supplements, a Medical ID and past fasts.

## Housekeeping
- Project lives at `C:\Users\abhir\projects\FITNESS` (moved out of OneDrive on 2026-12-03; the old OneDrive copy is only a backup).
- GitHub account: abhiramsudharsanan007 (backup/remote).
- Keep this file updated when we make new decisions.
