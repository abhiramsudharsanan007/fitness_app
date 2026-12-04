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
import { Ionicons } from "@/components/ui/Icon";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { Button, Txt } from "@/components/ui";
import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type Source = HTMLCanvasElement;
type Decode = (frame: Source, glare: boolean) => Promise<string | null>;
type DetectorCtor = new (opts: { formats: string[] }) => {
  detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]>;
};

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "qr_code"];

/** Always offer the scanner on the web: without a live camera (plain http, or
 * no camera at all) it falls back to decoding a photo from the phone's camera. */
export const scannerSupported = () => typeof window !== "undefined";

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

export function BarcodeScanner({ onCode }: { onCode: (code: string) => void }) {
  const { c } = useTheme();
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
  const photoButton = (
    <Button
      label={still === "reading" ? "Reading photo" : "Scan from a photo"}
      icon="image-outline"
      variant="secondary"
      loading={still === "reading"}
      onPress={() => fileInput.current?.click()}
    />
  );
  const stillNote =
    still === "failed" ? (
      <Txt variant="caption" tone="danger">
        No barcode found in that photo. Take it straight on, close enough that
        the code fills about half the picture.
      </Txt>
    ) : null;

  if (
    status === "blocked" ||
    status === "nocamera" ||
    status === "insecure" ||
    status === "noscanner"
  ) {
    return (
      <View style={{ gap: 10 }}>
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            alignItems: "flex-start",
            padding: 14,
            borderRadius: RADIUS.lg,
            backgroundColor: c.raised,
          }}
        >
          <Ionicons name="videocam-off-outline" size={20} color={c.inkMuted} />
          <Txt variant="caption" tone="muted" style={{ flex: 1 }}>
            {status === "insecure"
              ? "Live scanning needs a secure (https) address. Take a photo of the barcode instead, or type the number printed under it."
              : status === "noscanner"
              ? "The scanner didn't load. Check your connection and reopen this, or type the number printed under the barcode."
              : status === "nocamera"
                ? "No live camera here. Scan from a photo, or type the number printed under the barcode."
                : "Camera access is blocked. Allow it from the camera icon in the address bar, scan from a photo, or type the number below."}
          </Txt>
        </View>
        {photoInput}
        <View style={{ flexDirection: "row" }}>{photoButton}</View>
        {stillNote}
      </View>
    );
  }

  const frameColor = status === "found" ? c.success : "#fff";
  const round = {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  } as const;
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          borderRadius: RADIUS.lg,
          overflow: "hidden",
          backgroundColor: "#000",
          aspectRatio: 4 / 3,
        }}
      >
        <video
          ref={video}
          muted
          playsInline
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        {/* Aiming guide: the band decoded most often */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: "10%",
            right: "10%",
            top: "30%",
            bottom: "30%",
            borderWidth: 2,
            borderColor: frameColor,
            borderRadius: 12,
            opacity: status === "starting" ? 0.4 : 0.9,
          }}
        />
        {status === "starting" && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 12,
              alignItems: "center",
            }}
          >
            <Txt variant="caption" style={{ color: "#fff" }}>
              Starting camera
            </Txt>
          </View>
        )}
        <View style={{ position: "absolute", top: 10, right: 10, gap: 8 }}>
          {torch !== null && (
            <Pressable
              onPress={toggleTorch}
              accessibilityRole="button"
              accessibilityLabel={
                torch ? "Turn the torch off" : "Turn the torch on"
              }
              style={[
                round,
                { backgroundColor: torch ? "#fff" : "rgba(0,0,0,0.5)" },
              ]}
            >
              <Ionicons
                name={torch ? "flashlight" : "flashlight-outline"}
                size={20}
                color={torch ? "#000" : "#fff"}
              />
            </Pressable>
          )}
          {zoom && (
            <Pressable
              onPress={toggleZoom}
              accessibilityRole="button"
              accessibilityLabel={zoom.value > 1.4 ? "Zoom out" : "Zoom in"}
              style={[
                round,
                {
                  backgroundColor:
                    zoom.value > 1.4 ? "#fff" : "rgba(0,0,0,0.5)",
                },
              ]}
            >
              <Txt
                variant="captionStrong"
                style={{ color: zoom.value > 1.4 ? "#000" : "#fff" }}
              >
                {zoom.value > 1.4 ? "2×" : "1×"}
              </Txt>
            </Pressable>
          )}
        </View>
      </View>
      <Txt variant="caption" tone="muted">
        {status === "found"
          ? "Got it. Looking it up."
          : slow
            ? "Curved pack? Turn it so barcode bars stand upright, keep the middle of the code in the frame and step back a little (use 2× if you have it). Or scan from a photo."
            : "Point at a barcode or QR code. Either is picked up automatically."}
      </Txt>
      {photoInput}
      {status !== "found" && (
        <View style={{ flexDirection: "row" }}>{photoButton}</View>
      )}
      {stillNote}
    </View>
  );
}
