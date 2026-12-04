// A shareable picture of the period summary, drawn on a canvas in the browser
// (no extra library): the dusk gradient, a low sun, one sentence and four
// numbers. Shared as a PNG where the browser can share files, else downloaded.
// Web only; the phone apps share the text version.
import { APP_NAME, TAGLINE } from "@/constants/brand";
import { GRADIENT } from "@/constants/theme";

export interface CardStat {
  label: string;
  value: string;
  color: string;
}

const W = 1080;
const H = 1350;
const FONT = "Manrope, system-ui, sans-serif";

/** Break text into lines that fit `max` pixels. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function drawShareCard(title: string, sentence: string, stats: CardStat[]): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, GRADIENT[0]);
  g.addColorStop(1, GRADIENT[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // The low sun, as in the logo.
  ctx.fillStyle = "rgba(255,201,160,0.16)";
  ctx.beginPath();
  ctx.arc(W - 120, 150, 330, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,201,160,0.9)";
  ctx.beginPath();
  ctx.arc(W - 170, 210, 46, 0, Math.PI * 2);
  ctx.fill();

  const x = 96;
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(APP_NAME, x, 170);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText(TAGLINE, x, 220);

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(title, x, 400);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 60px ${FONT}`;
  const lines = wrap(ctx, sentence, W - x * 2).slice(0, 5);
  lines.forEach((l, i) => ctx.fillText(l, x, 480 + i * 76));

  // Two by two numbers at the bottom.
  const top = 900;
  stats.slice(0, 4).forEach((s, i) => {
    const sx = x + (i % 2) * 450;
    const sy = top + Math.floor(i / 2) * 210;
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText(s.value, sx, sy);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(sx + 10, sy + 44, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = `600 32px ${FONT}`;
    ctx.fillText(s.label, sx + 32, sy + 55);
  });

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

/** Share the picture if the browser can share files; otherwise download it. Returns what happened. */
export async function shareCard(title: string, sentence: string, stats: CardStat[], text: string): Promise<"shared" | "downloaded" | "failed"> {
  const blob = await drawShareCard(title, sentence, stats);
  if (!blob) return "failed";
  const file = new File([blob], `${APP_NAME.toLowerCase()}-summary.png`, { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return "shared";
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return "shared";
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
