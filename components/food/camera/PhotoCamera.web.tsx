// Live camera for meal photos in the browser. On a laptop the file picker
// can't open the webcam, so this shows the camera in the page with a shutter
// button. The shot is shrunk to 768 px JPEG right here, like every meal photo.
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { Txt } from "@/components/ui";
import type { PreparedPhoto } from "@/lib/photo";
import { CamHint, camStyles, NoCamera, Viewfinder } from "./CameraParts";
import { Shutter } from "./Shutter";

const liveCameraSupported = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

const MAX = 768;

type Status = "starting" | "live" | "blocked" | "nocamera";

export function PhotoCamera({ onShot, onLibrary }: { onShot: (photo: PreparedPhoto) => void; onLibrary: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>("starting");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [cameras, setCameras] = useState(1);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    setStatus("starting");
    if (!liveCameraSupported()) {
      setStatus("nocamera");
      return;
    }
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
      <View style={camStyles.side}>
        <NoCamera>
          {status === "nocamera"
            ? "No live camera here. Choose a photo instead."
            : "Camera access is blocked. Allow it from the camera icon in the address bar, or choose a photo instead."}
        </NoCamera>
        <Shutter ready={false} onShoot={shoot} onLibrary={onLibrary} />
      </View>
    );
  }

  return (
    <View style={camStyles.side}>
      <Viewfinder>
        <video
          ref={video}
          muted
          playsInline
          style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", transform: facing === "user" ? "scaleX(-1)" : undefined }}
        />
        {status === "starting" && (
          <View pointerEvents="none" style={camStyles.starting}>
            <Txt variant="caption" color="#fff">Starting camera</Txt>
          </View>
        )}
      </Viewfinder>
      <CamHint>Fit the whole plate in the picture.</CamHint>
      <Shutter
        ready={status === "live"}
        onShoot={shoot}
        onLibrary={onLibrary}
        onFlip={cameras > 1 ? () => setFacing(facing === "environment" ? "user" : "environment") : undefined}
      />
    </View>
  );
}
