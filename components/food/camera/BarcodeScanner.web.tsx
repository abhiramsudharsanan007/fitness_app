// Live barcode and QR code scanning in the browser.
// Uses the built-in BarcodeDetector where it exists (Chrome on Android and
// macOS), and otherwise the open-source ZXing decoder, loaded only when the
// camera opens. That covers Chrome and Edge on Windows, Firefox and Safari.
//
// Curved packs (bottles, cans, chip bags) squash the bars near the edges, so
// one fixed crop often misses. Each frame we try a different view of the
// picture in turn: the aiming band, a magnified centre (the flattest part of
// a curve), the whole frame, and a second thresholding method that copes
// better with glare. A full cycle takes under half a second.
// If the live view still struggles, "Scan from a photo" decodes a full
// resolution still from the phone's own camera, which focuses much better.
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { Txt } from "@/components/ui";
import { CamButton, CamHint, CamRound, camStyles, NoCamera, Viewfinder } from "./CameraParts";

type Source = HTMLCanvasElement;
type Decode = (frame: Source, glare: boolean) => Promise<string | null>;
type DetectorCtor = new (opts: { formats: string[] }) => {
  detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]>;
};

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "qr_code"];

/** Browsers only give pages a live camera on https or localhost. */
const liveCamera = () => !!navigator.mediaDevices?.getUserMedia;

/** A part of the picture to decode: fractions of the frame, and how wide to draw it. */
interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
  width: number;
  glare: boolean;
}
const CROPS: Crop[] = [
  { x: 0.1, y: 0.3, w: 0.8, h: 0.4, width: 1280, glare: false }, // the aiming band
  { x: 0.25, y: 0.36, w: 0.5, h: 0.28, width: 1100, glare: false }, // magnified centre
  { x: 0.1, y: 0.3, w: 0.8, h: 0.4, width: 1280, glare: true }, // band, glare-tolerant
  { x: 0, y: 0, w: 1, h: 1, width: 1100, glare: false }, // whole frame
  { x: 0.2, y: 0.1, w: 0.6, h: 0.8, width: 900, glare: false }, // centre square, for QR codes
];

let decoderPromise: Promise<Decode> | null = null;

function getDecoder(): Promise<Decode> {
  // Forget a failed load (e.g. a dropped connection) so the next try starts fresh.
  return (decoderPromise ??= makeDecoder().catch((e) => {
    decoderPromise = null;
    throw e;
  }));
}

async function makeDecoder(): Promise<Decode> {
  const w = window as unknown as {
    BarcodeDetector?: DetectorCtor & {
      getSupportedFormats?: () => Promise<string[]>;
    };
  };
  if (w.BarcodeDetector) {
    const supported =
      (await w.BarcodeDetector.getSupportedFormats?.().catch(() => [])) ?? [];
    if (FORMATS.some((f) => supported.includes(f))) {
      const d = new w.BarcodeDetector({
        formats: FORMATS.filter((f) => supported.includes(f)),
      });
      return async (frame) =>
        (await d.detect(frame).catch(() => []))[0]?.rawValue ?? null;
    }
  }
  const [{ HTMLCanvasElementLuminanceSource }, zx] = await Promise.all([
    import("@zxing/browser"),
    import("@zxing/library"),
  ]);
  const hints = new Map<unknown, unknown>([
    [
      zx.DecodeHintType.POSSIBLE_FORMATS,
      [
        zx.BarcodeFormat.EAN_13,
        zx.BarcodeFormat.EAN_8,
        zx.BarcodeFormat.UPC_A,
        zx.BarcodeFormat.UPC_E,
        zx.BarcodeFormat.QR_CODE,
      ],
    ],
    [zx.DecodeHintType.TRY_HARDER, true],
  ]);
  const reader = new zx.MultiFormatReader();
  reader.setHints(hints as never);
  return async (frame, glare) => {
    try {
      const lum = new HTMLCanvasElementLuminanceSource(frame);
      // Hybrid thresholds each small area on its own (good for uneven light);
      // global uses one threshold per row (better on shiny, curved foil).
      const bin = glare
        ? new zx.GlobalHistogramBinarizer(lum)
        : new zx.HybridBinarizer(lum);
      return reader.decodeWithState(new zx.BinaryBitmap(bin)).getText();
    } catch {
      return null; // nothing readable in this view
    } finally {
      reader.reset();
    }
  };
}

/** Draw one view of `src` into `out`, scaled to the view's width. */
function draw(
  out: HTMLCanvasElement,
  src: CanvasImageSource,
  sw: number,
  sh: number,
  v: Crop,
  rotate = false,
) {
  const cw = sw * v.w;
  const ch = sh * v.h;
  const scale = v.width / cw;
  const w = Math.round(cw * scale);
  const h = Math.round(ch * scale);
  out.width = rotate ? h : w;
  out.height = rotate ? w : h;
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  if (rotate) {
    ctx.translate(out.width, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.drawImage(src, sw * v.x, sh * v.y, cw, ch, 0, 0, w, h);
  ctx.restore();
}

/** Decode a still photo: every view, upright and turned sideways. */
async function decodeStill(file: File): Promise<string | null> {
  const decode = await getDecoder();
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    const views: Crop[] = [
      { x: 0, y: 0, w: 1, h: 1, width: 1600, glare: false },
      { x: 0, y: 0, w: 1, h: 1, width: 1600, glare: true },
      { x: 0.2, y: 0.25, w: 0.6, h: 0.5, width: 1400, glare: false },
      { x: 0.2, y: 0.25, w: 0.6, h: 0.5, width: 1400, glare: true },
      { x: 0.1, y: 0.1, w: 0.8, h: 0.8, width: 1000, glare: false },
    ];
    for (const rotate of [false, true]) {
      for (const v of views) {
        draw(canvas, img, img.width, img.height, v, rotate);
        const code = await decode(canvas, v.glare);
        if (code) return code;
      }
    }
    return null;
  } finally {
    img.close();
  }
}

type Status =
  | "starting"
  | "scanning"
  | "found"
  | "blocked"
  | "nocamera"
  | "insecure"
  | "noscanner";
type Caps = {
  torch?: boolean;
  zoom?: { min: number; max: number };
  focusMode?: string[];
};

export function BarcodeScanner({ onCode, onType }: { onCode: (code: string) => void; onType: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const doneRef = useRef(false);
  const [status, setStatus] = useState<Status>("starting");
  const [torch, setTorch] = useState<boolean | null>(null); // null: the camera has no torch
  const [zoom, setZoom] = useState<{ value: number; max: number } | null>(null); // null: no zoom
  const [slow, setSlow] = useState(false);
  const [still, setStill] = useState<"idle" | "reading" | "failed">("idle");

  const finish = (code: string) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setStatus("found");
    navigator.vibrate?.(60);
    setTimeout(() => onCode(code), 250);
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const canvas = document.createElement("canvas");
    doneRef.current = false;
    // After 8 seconds without a read, point to the tips and the photo option.
    const slowTimer = setTimeout(() => setSlow(true), 8000);

    (async () => {
      if (!liveCamera()) {
        setStatus(window.isSecureContext ? "nocamera" : "insecure");
        return;
      }
      try {
        const decoderP = getDecoder();
        decoderP.catch(() => {}); // handled below, after the camera starts
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (stopped || !video.current) return;
        const track = stream.getVideoTracks()[0];
        trackRef.current = track;
        const caps = (track.getCapabilities?.() ?? {}) as Caps;
        if (caps.torch) setTorch(false);
        if (caps.zoom && caps.zoom.max >= 1.5)
          setZoom({ value: Math.max(1, caps.zoom.min), max: caps.zoom.max });
        // Keep refocusing as the pack moves; ignored where unsupported.
        if (caps.focusMode?.includes("continuous")) {
          track
            .applyConstraints({
              advanced: [
                { focusMode: "continuous" } as MediaTrackConstraintSet,
              ],
            })
            .catch(() => {});
        }
        video.current.srcObject = stream;
        await video.current.play();
        let decode: Decode;
        try {
          decode = await decoderP;
        } catch {
          stream.getTracks().forEach((t) => t.stop());
          if (!stopped) setStatus("noscanner");
          return;
        }
        if (stopped) return;
        setStatus("scanning");

        let i = 0;
        const tick = async () => {
          const v = video.current;
          if (stopped || doneRef.current || !v) return;
          if (v.videoWidth) {
            const view = CROPS[i++ % CROPS.length];
            draw(canvas, v, v.videoWidth, v.videoHeight, view);
            const code = await decode(canvas, view.glare);
            if (code && !stopped) return finish(code);
          }
          timer = setTimeout(tick, 90);
        };
        tick();
      } catch (e) {
        if (stopped) return;
        const name = (e as { name?: string })?.name;
        setStatus(
          name === "NotFoundError" || name === "OverconstrainedError"
            ? "nocamera"
            : "blocked",
        );
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(slowTimer);
      stream?.getTracks().forEach((t) => t.stop());
      trackRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onCode]);

  const toggleTorch = async () => {
    const t = trackRef.current;
    if (!t || torch === null) return;
    try {
      await t.applyConstraints({
        advanced: [{ torch: !torch } as MediaTrackConstraintSet],
      });
      setTorch(!torch);
    } catch {
      setTorch(null);
    }
  };

  const toggleZoom = async () => {
    const t = trackRef.current;
    if (!t || !zoom) return;
    const next = zoom.value < 1.5 ? Math.min(2, zoom.max) : 1;
    try {
      await t.applyConstraints({
        advanced: [{ zoom: next } as MediaTrackConstraintSet],
      });
      setZoom({ ...zoom, value: next });
    } catch {
      setZoom(null);
    }
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    setStill("reading");
    try {
      const code = await decodeStill(file);
      if (code) return finish(code);
      setStill("failed");
    } catch {
      setStill("failed");
    }
  };

  const photoInput = (
    <input
      ref={fileInput}
      type="file"
      accept="image/*"
      capture="environment"
      style={{ display: "none" }}
      onChange={(e) => {
        onFile(e.currentTarget.files?.[0]);
        e.currentTarget.value = "";
      }}
    />
  );
  const controls = (
    <View style={camStyles.controls}>
      <CamButton label={still === "reading" ? "Reading photo" : "Scan from a photo"} icon="image-outline" busy={still === "reading"} onPress={() => fileInput.current?.click()} />
      <CamButton label="Type the number" icon="keypad-outline" onPress={onType} />
    </View>
  );
  const stillFailed = "No barcode found in that photo. Take it straight on, close enough that the code fills about half the picture.";

  if (status === "blocked" || status === "nocamera" || status === "insecure" || status === "noscanner") {
    return (
      <View style={camStyles.side}>
        <NoCamera>
          {status === "insecure"
            ? "Live scanning needs a secure (https) address. Take a photo of the barcode instead, or type the number printed under it."
            : status === "noscanner"
              ? "The scanner didn't load. Check your connection and reopen this, or type the number printed under the barcode."
              : status === "nocamera"
                ? "No live camera here. Scan from a photo, or type the number printed under the barcode."
                : "Camera access is blocked. Allow it from the camera icon in the address bar, scan from a photo, or type the number."}
        </NoCamera>
        {photoInput}
        {still === "failed" ? <CamHint warn>{stillFailed}</CamHint> : null}
        {controls}
      </View>
    );
  }

  return (
    <View style={camStyles.side}>
      <Viewfinder>
        <video ref={video} muted playsInline style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} />
        {/* Aiming guide: the band decoded most often */}
        <View pointerEvents="none" style={[camStyles.aim, { borderColor: status === "found" ? "#5CC6AE" : "#fff", opacity: status === "starting" ? 0.4 : 0.9 }]} />
        {status === "starting" && (
          <View pointerEvents="none" style={camStyles.starting}>
            <Txt variant="caption" color="#fff">Starting camera</Txt>
          </View>
        )}
        <View style={camStyles.corner}>
          {torch !== null && <CamRound icon={torch ? "flashlight" : "flashlight-outline"} label={torch ? "Turn the torch off" : "Turn the torch on"} on={torch} onPress={toggleTorch} />}
          {zoom && <CamRound text={zoom.value > 1.4 ? "2×" : "1×"} label={zoom.value > 1.4 ? "Zoom out" : "Zoom in"} on={zoom.value > 1.4} onPress={toggleZoom} />}
        </View>
      </Viewfinder>
      <CamHint warn={still === "failed"}>
        {status === "found"
          ? "Got it. Looking it up."
          : still === "failed"
            ? stillFailed
            : slow
              ? "Curved pack? Turn it so barcode bars stand upright, keep the middle of the code in the frame and step back a little (use 2× if you have it). Or scan from a photo."
              : "Point at a barcode or QR code. Either is picked up automatically."}
      </CamHint>
      {photoInput}
      {controls}
    </View>
  );
}
