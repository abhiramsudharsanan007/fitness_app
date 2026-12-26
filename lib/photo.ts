// Shrink a photo before it leaves the device: 768 px on the long side as JPEG.
// That's plenty for recognising food, uploads fast on mobile data, and the
// server asks the AI for low resolution, so a photo costs a few hundred tokens.
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";

import { dropTempPhoto } from "./temp-photo";

export interface PreparedPhoto {
  uri: string;
  data: string; // base64, no data: prefix
  mime: "image/jpeg";
}

export async function preparePhoto(uri: string, width?: number, height?: number): Promise<PreparedPhoto> {
  const MAX = 768;
  const landscape = (width ?? 0) >= (height ?? 0);
  const resize = width && height && Math.max(width, height) <= MAX ? [] : [{ resize: landscape ? { width: MAX } : { height: MAX } }];
  const out = await manipulateAsync(uri, resize, { compress: 0.6, format: SaveFormat.JPEG, base64: true });
  dropTempPhoto(uri); // the full-size copy
  if (!out.base64) throw new Error("Couldn't read that photo.");
  return { uri: out.uri, data: out.base64, mime: "image/jpeg" };
}
