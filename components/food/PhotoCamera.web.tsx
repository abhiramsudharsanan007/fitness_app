// Live camera for meal photos in the browser. On a laptop the file picker
// can't open the webcam, so this shows the camera in the page with a shutter
// button. The shot is shrunk to 768 px JPEG right here, like every meal photo.
import { Ionicons } from "@/components/ui/Icon";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { Txt } from "@/components/ui";
import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { PreparedPhoto } from "@/lib/photo";

export const liveCameraSupported = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

const MAX = 768;

type Status = "starting" | "live" | "blocked" | "nocamera";

export function PhotoCamera({ onShot, onCancel }: { onShot: (photo: PreparedPhoto) => void; onCancel: () => void }) {
  const { c } = useTheme();
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>("starting");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [cameras, setCameras] = useState(1);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    setStatus("starting");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (stopped || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        if (stopped) return;
        setStatus("live");
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        setCameras(devices.filter((d) => d.kind === "videoinput").length);
      } catch (e) {
        if (stopped) return;
        const name = (e as { name?: string })?.name;
        setStatus(name === "NotFoundError" || name === "OverconstrainedError" ? "nocamera" : "blocked");
      }
    })();
    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  const shoot = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const scale = Math.min(1, MAX / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // The front camera preview is mirrored; save the photo the right way round.
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const uri = canvas.toDataURL("image/jpeg", 0.6);
    onShot({ uri, data: uri.slice(uri.indexOf(",") + 1), mime: "image/jpeg" });
  };

  if (status === "blocked" || status === "nocamera") {
    return (
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", padding: 14, borderRadius: RADIUS.lg, backgroundColor: c.canvas }}>
        <Ionicons name="videocam-off-outline" size={20} color={c.inkMuted} />
        <Txt variant="caption" tone="muted" style={{ flex: 1 }}>
          {status === "nocamera"
            ? "No camera found on this device. Choose a photo from your files instead."
            : "Camera access is blocked. Allow it from the camera icon in the address bar, or choose a photo from your files."}
        </Txt>
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Close camera" hitSlop={8}>
          <Ionicons name="close" size={20} color={c.inkMuted} />
        </Pressable>
      </View>
    );
  }

  const round = { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.5)" } as const;
  return (
    <View style={{ borderRadius: RADIUS.lg, overflow: "hidden", backgroundColor: "#000", aspectRatio: 4 / 3, maxHeight: 420 }}>
      <video
        ref={video}
        muted
        playsInline
        style={{ width: "100%", height: "100%", objectFit: "cover", transform: facing === "user" ? "scaleX(-1)" : undefined }}
      />
      {status === "starting" && (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: "45%", alignItems: "center" }}>
          <Txt variant="caption" style={{ color: "#fff" }}>
            Starting camera
          </Txt>
        </View>
      )}
      <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Close camera" style={[round, { position: "absolute", top: 10, left: 10 }]}>
        <Ionicons name="close" size={20} color="#fff" />
      </Pressable>
      {cameras > 1 && (
        <Pressable
          onPress={() => setFacing(facing === "environment" ? "user" : "environment")}
          accessibilityRole="button"
          accessibilityLabel="Switch camera"
          style={[round, { position: "absolute", top: 10, right: 10 }]}
        >
          <Ionicons name="camera-reverse-outline" size={20} color="#fff" />
        </Pressable>
      )}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 14, alignItems: "center" }}>
        <Pressable
          onPress={shoot}
          disabled={status !== "live"}
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          style={({ pressed }) => ({
            width: 68,
            height: 68,
            borderRadius: 34,
            borderWidth: 4,
            borderColor: "#fff",
            alignItems: "center",
            justifyContent: "center",
            opacity: status === "live" ? 1 : 0.4,
            transform: [{ scale: pressed ? 0.92 : 1 }],
          })}
        >
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#fff" }} />
        </Pressable>
      </View>
    </View>
  );
}
