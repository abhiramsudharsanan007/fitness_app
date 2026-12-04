// "Deleted. Undo" for a few seconds after something is removed, instead of
// asking "are you sure?" first. One undo at a time; a newer delete replaces it.
import { create } from "zustand";

interface UndoState {
  message: string | null;
  restore: (() => void) | null;
  /** Changes with every offer, so the toast restarts its timer. */
  id: number;
}

export const useUndo = create<UndoState>(() => ({ message: null, restore: null, id: 0 }));

export const UNDO_MS = 6000;

export function offerUndo(message: string, restore: () => void) {
  useUndo.setState((s) => ({ message, restore, id: s.id + 1 }));
}

export function dismissUndo() {
  useUndo.setState({ message: null, restore: null });
}

export function runUndo() {
  const { restore } = useUndo.getState();
  dismissUndo();
  restore?.();
}
