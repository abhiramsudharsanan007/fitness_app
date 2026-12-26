// The phone's camera and photo picker leave copies in the app's cache folder.
// Zenith doesn't keep photos, so each copy is deleted once it's been used.
// In the browser there are no files to clear (temp-photo.web.ts).
import { File, Paths } from "expo-file-system";

/** Delete a temporary photo. Only ever touches files in the app's own cache. */
export function dropTempPhoto(uri: string) {
  try {
    if (!uri.startsWith(Paths.cache.uri)) return;
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Already gone, or the system is clearing its cache: nothing to do.
  }
}
