// Draws the Zenith logo and renders every app icon from it.
//
//   The mark: a rising chevron (a peak, and progress) with a fainter one
//   below, the sun at its highest point (the zenith), and an orbit ring
//   around them (the "360"). It sits on the daybreak sky.
//
// Run: node scripts/make-icons.js   (draws with Playwright, already a dev
// dependency, in the installed Edge)
// Writes assets/brand/*.svg, public/*.png and assets/images/*.png.
const fs = require("node:fs");
const path = require("node:path");

const { chromium } = require("@playwright/test");

const ROOT = path.join(__dirname, "..");

// ── The artwork, on a 1024 grid ──
const BG = `
  <linearGradient id="dusk" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#0e2a4c"/>
    <stop offset="0.55" stop-color="#1f5f8c"/>
    <stop offset="1" stop-color="#ff9f5a"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.27" r="0.42">
    <stop offset="0" stop-color="#ffd6b8" stop-opacity="0.45"/>
    <stop offset="1" stop-color="#ffd6b8" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="peak" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/>
    <stop offset="1" stop-color="#dcebfa"/>
  </linearGradient>`;

/** Ring (gap at the top for the sun), two rising chevrons and the sun. `ink` overrides every colour (monochrome). */
function mark(ink) {
  const white = ink ?? "#ffffff";
  return `
  <path d="M624.4 281.8 A300 300 0 1 1 399.6 281.8" fill="none" stroke="${white}" stroke-opacity="${ink ? 1 : 0.38}" stroke-width="44" stroke-linecap="round"/>
  <path d="M352 724 L512 560 L672 724" fill="none" stroke="${white}" stroke-opacity="${ink ? 1 : 0.45}" stroke-width="84" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M352 584 L512 420 L672 584" fill="none" stroke="${ink ?? "url(#peak)"}" stroke-width="92" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="512" cy="260" r="58" fill="${ink ?? "#ffc145"}"/>`;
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

let page;
async function png(svg, size, out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  const data = await page.screenshot({ path: path.join(ROOT, out), omitBackground: true });
  console.log(`${out} (${size}px, ${(data.length / 1024).toFixed(1)} KB)`);
}

async function main() {
const browser = await chromium.launch({ channel: "msedge" });
page = await browser.newPage();

// Sources, kept in the repo.
fs.writeFileSync(path.join(ROOT, "assets/brand/zenith-icon.svg"), icon());
fs.writeFileSync(path.join(ROOT, "assets/brand/zenith-mark.svg"), icon({ background: false }));

// Web / PWA.
await png(icon(), 192, "public/icon-192.png");
await png(icon(), 512, "public/icon-512.png");
await png(icon({ round: false, scale: 0.78 }), 512, "public/icon-maskable-512.png"); // content inside the 80% safe circle
await png(icon({ round: false }), 180, "public/apple-touch-icon.png"); // iOS rounds the corners itself
await png(icon(), 48, "assets/images/favicon.png");

// Native (Expo).
await png(icon({ round: false }), 1024, "assets/images/icon.png");
// The splash carries its own sky: Android phones (Samsung) put a white tile behind a see-through one.
await png(icon({ scale: 0.9 }), 1024, "assets/images/splash-icon.png");
await png(icon({ round: false, background: false, scale: 0.62 }), 1024, "assets/images/android-icon-foreground.png");
await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>${BG}</defs><rect width="1024" height="1024" fill="url(#dusk)"/></svg>`, 1024, "assets/images/android-icon-background.png");
await png(icon({ round: false, background: false, scale: 0.62, ink: "#ffffff" }), 1024, "assets/images/android-icon-monochrome.png");

await browser.close();
}
void main();
