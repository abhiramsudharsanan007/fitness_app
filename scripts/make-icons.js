// Draws the Zenith logo and renders every app icon from it.
//
//   The mark: a rising chevron (a peak, and progress) with a fainter one
//   below, the sun at its highest point (the zenith), and an orbit ring
//   around them (the "360"). It sits on the app's dusk gradient.
//
// Run: node scripts/make-icons.js <path to a folder with @resvg/resvg-js installed>
// (resvg isn't a project dependency: icons change rarely, so install it
// somewhere temporary, e.g. `npm i @resvg/resvg-js` in a scratch folder.)
// Writes assets/brand/*.svg, public/*.png and assets/images/*.png.
const fs = require("node:fs");
const path = require("node:path");

const resvgDir = process.argv[2];
if (!resvgDir) {
  console.error("Usage: node scripts/make-icons.js <folder with @resvg/resvg-js installed>");
  process.exit(1);
}
const { Resvg } = require(path.join(path.resolve(resvgDir), "node_modules", "@resvg", "resvg-js"));

const ROOT = path.join(__dirname, "..");

// ── The artwork, on a 1024 grid ──
const BG = `
  <linearGradient id="dusk" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#232063"/>
    <stop offset="0.55" stop-color="#4b3392"/>
    <stop offset="1" stop-color="#b8648c"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.27" r="0.42">
    <stop offset="0" stop-color="#ffd6b8" stop-opacity="0.45"/>
    <stop offset="1" stop-color="#ffd6b8" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="peak" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/>
    <stop offset="1" stop-color="#e6defa"/>
  </linearGradient>`;

/** Ring (gap at the top for the sun), two rising chevrons and the sun. `ink` overrides every colour (monochrome). */
function mark(ink) {
  const white = ink ?? "#ffffff";
  return `
  <path d="M624.4 281.8 A300 300 0 1 1 399.6 281.8" fill="none" stroke="${white}" stroke-opacity="${ink ? 1 : 0.38}" stroke-width="44" stroke-linecap="round"/>
  <path d="M352 724 L512 560 L672 724" fill="none" stroke="${white}" stroke-opacity="${ink ? 1 : 0.45}" stroke-width="84" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M352 584 L512 420 L672 584" fill="none" stroke="${ink ?? "url(#peak)"}" stroke-width="92" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="512" cy="260" r="58" fill="${ink ?? "#ffc9a0"}"/>`;
}

/** A full icon. `round` gives the app-tile corners; `scale` shrinks the mark for safe zones. */
function icon({ round = true, scale = 1, background = true, ink } = {}) {
  const t = `translate(${512 * (1 - scale)} ${512 * (1 - scale)}) scale(${scale})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>${BG}</defs>
  ${background ? `<rect width="1024" height="1024" rx="${round ? 232 : 0}" fill="url(#dusk)"/><rect width="1024" height="1024" rx="${round ? 232 : 0}" fill="url(#glow)"/>` : ""}
  <g transform="${t}">${mark(ink)}</g>
</svg>`;
}

function png(svg, size, out) {
  const data = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
  fs.writeFileSync(path.join(ROOT, out), data);
  console.log(`${out} (${size}px, ${(data.length / 1024).toFixed(1)} KB)`);
}

// Sources, kept in the repo.
fs.writeFileSync(path.join(ROOT, "assets/brand/zenith-icon.svg"), icon());
fs.writeFileSync(path.join(ROOT, "assets/brand/zenith-mark.svg"), icon({ background: false }));

// Web / PWA.
png(icon(), 192, "public/icon-192.png");
png(icon(), 512, "public/icon-512.png");
png(icon({ round: false, scale: 0.78 }), 512, "public/icon-maskable-512.png"); // content inside the 80% safe circle
png(icon({ round: false }), 180, "public/apple-touch-icon.png"); // iOS rounds the corners itself
png(icon(), 48, "assets/images/favicon.png");

// Native (Expo).
png(icon({ round: false }), 1024, "assets/images/icon.png");
png(icon({ round: false, background: false }), 1024, "assets/images/splash-icon.png");
png(icon({ round: false, background: false, scale: 0.62 }), 1024, "assets/images/android-icon-foreground.png");
png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>${BG}</defs><rect width="1024" height="1024" fill="url(#dusk)"/></svg>`, 1024, "assets/images/android-icon-background.png");
png(icon({ round: false, background: false, scale: 0.62, ink: "#ffffff" }), 1024, "assets/images/android-icon-monochrome.png");
