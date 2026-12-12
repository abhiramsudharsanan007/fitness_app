import type { Exercise } from "../../lib/api";

export const count: number;
export function searchByName(query: string, limit?: number): Exercise[];
export function byMuscle(muscle: string, limit?: number): Exercise[];
export function byRegion(muscles: readonly string[], limit?: number): Exercise[];
export function guideFor(name: string): Exercise | null;
