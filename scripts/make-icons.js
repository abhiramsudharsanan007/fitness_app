// Draws the app icon (three health rings) and writes every size the app
// needs: Expo icon, favicon, splash, Android adaptive layers and PWA icons.
// Run: node scripts/make-icons.js
const fs = require("fs");
const path = require("path");
const Jimp = require("jimp-compact");

const RINGS = [
  { color: [0xe5, 0x48, 0x4d], r: 0.4, p: 0.86 }, // Exercise
  { color: [0x46, 0xa7, 0x58], r: 0.29, p: 0.72 }, // Move
  { color: [0xc2, 0x45, 0x9b], r: 0.18, p: 0.6 }, // Fuel
];
const WIDTH = 0.088; // ring thickness, as a share of the icon
const TRACK = 0.22; // opacity of the unfilled part of each ring

/** Signed distance (in px) from a point to a ring arc with round caps. */
function arcDistance(x, y, R, w, p) {
  const r = Math.hypot(x, y);
  // Angle clockwise from 12 o'clock, 0..1.
  let a = Math.atan2(x, -y) / (2 * Math.PI);
  if (a < 0) a += 1;
  if (a <= p) return Math.abs(r - R) - w / 2;
  const cap = (t) => {
    const ang = t * 2 * Math.PI;
    return Math.hypot(x - R * Math.sin(ang), y + R * Math.cos(ang)) - w / 2;
  };
  return Math.min(cap(0), cap(p));
}

/**
 * @param size   output size in px
 * @param scale  how much of the canvas the rings fill (1 = full, smaller for safe zones)
 * @param bg     [r,g,b] or null for transparent
 * @param mono   draw rings in white only (Android monochrome)
 */
function draw(size, { scale = 1, bg = [0, 0, 0], mono = false } = {}) {
  const img = new Jimp(size, size, 0x00000000);
  const d = img.bitmap.data;
  const S = 3; // 3×3 supersampling for smooth edges
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const x = (px + (sx + 0.5) / S) / size - 0.5;
          const y = (py + (sy + 0.5) / S) / size - 0.5;
          let c = bg ? [...bg] : [0, 0, 0];
          let alpha = bg ? 1 : 0;
          for (const ring of RINGS) {
            const rr = ring.r * scale;
            const w = WIDTH * scale;
            const col = mono ? [255, 255, 255] : ring.color;
            // Track (full circle, faint), then the filled arc.
            const onTrack = Math.abs(Math.hypot(x, y) - rr) - w / 2 <= 0;
            const onArc = arcDistance(x, y, rr, w, ring.p) <= 0;
            const layer = onArc ? 1 : onTrack && !mono ? TRACK : 0;
            if (layer) {
              c = c.map((v, i) => v * (1 - layer) + col[i] * layer);
              alpha = alpha + layer * (1 - alpha);
            }
          }
          R += c[0]; G += c[1]; B += c[2]; A += alpha;
        }
      }
      // Colours were composited over black, so dividing by coverage
      // gives the straight (un-premultiplied) colour PNG expects.
      const i = (py * size + px) * 4;
      const k = A > 0 ? 1 / A : 0;
      d[i] = Math.min(255, Math.round(R * k));
      d[i + 1] = Math.min(255, Math.round(G * k));
      d[i + 2] = Math.min(255, Math.round(B * k));
      d[i + 3] = Math.round((A / (S * S)) * 255);
    }
  }
  return img;
}

async function main() {
  const root = path.join(__dirname, "..");
  const out = (p) => path.join(root, p);
  fs.mkdirSync(out("public"), { recursive: true });
  const jobs = [
    ["assets/images/icon.png", 1024, { scale: 0.92 }],
    ["assets/images/favicon.png", 48, { scale: 1.05 }],
    ["assets/images/splash-icon.png", 512, { scale: 1, bg: null }],
    // Android adaptive icons crop to a circle inside the middle ~66%.
    ["assets/images/android-icon-foreground.png", 512, { scale: 0.62, bg: null }],
    ["assets/images/android-icon-monochrome.png", 432, { scale: 0.62, bg: null, mono: true }],
    ["public/icon-192.png", 192, { scale: 0.92 }],
    ["public/icon-512.png", 512, { scale: 0.92 }],
    // Maskable: keep everything inside the 80% safe circle.
    ["public/icon-maskable-512.png", 512, { scale: 0.74 }],
    ["public/apple-touch-icon.png", 180, { scale: 0.9 }],
  ];
  for (const [file, size, opts] of jobs) {
    await draw(size, opts).writeAsync(out(file));
    console.log("wrote", file);
  }
  const bg = new Jimp(512, 512, 0x000000ff);
  await bg.writeAsync(out("assets/images/android-icon-background.png"));
  console.log("wrote assets/images/android-icon-background.png");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
