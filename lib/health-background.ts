// Background Health Connect reads happen only in the Android app
// (health-background.android.ts). Elsewhere there's nothing to schedule.
export async function setHealthBackground(_on: boolean) {}
