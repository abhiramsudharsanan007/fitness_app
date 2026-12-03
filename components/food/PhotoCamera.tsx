// On Android and iOS the system camera app takes meal photos (expo-image-picker),
// so there is no in-page camera. The web version lives in PhotoCamera.web.tsx.
import type { PreparedPhoto } from "@/lib/photo";

export const liveCameraSupported = () => false;

export function PhotoCamera(_: { onShot: (photo: PreparedPhoto) => void; onCancel: () => void }) {
  return null;
}
