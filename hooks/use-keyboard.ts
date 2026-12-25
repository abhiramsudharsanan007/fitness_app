// Whether the on-screen keyboard is open (phones only; always false on the web).
// The Android app draws edge to edge, so the window doesn't shrink for the
// keyboard: screens use this to hide the floating tab bar and drop the room
// they keep for it, and KeyboardAvoidingView lifts what's being typed into.
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, NativeScrollEvent, NativeSyntheticEvent, Platform, ScrollView, TextInput } from "react-native";

export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setShown(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

/** KeyboardAvoidingView's behaviour: lift the content on both phones, nothing on the web. */
export const KEYBOARD_BEHAVIOR = Platform.OS === "web" ? undefined : ("padding" as const);

/**
 * Keeps the field being typed in above the keyboard. Spread `scroll` on the
 * ScrollView and call `reveal` from each field's onFocus.
 */
export function useFieldInView() {
  const ref = useRef<ScrollView>(null);
  const offset = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reveal = useCallback(() => {
    if (Platform.OS === "web") return;
    if (timer.current) clearTimeout(timer.current);
    // After the screen has settled around the keyboard.
    timer.current = setTimeout(() => {
      const top = Keyboard.metrics()?.screenY;
      if (!top) return;
      TextInput.State.currentlyFocusedInput()?.measureInWindow((_x, y, _w, height) => {
        const over = y + height + 24 - top;
        if (over > 0) ref.current?.scrollTo({ y: offset.current + over, animated: true });
      });
    }, 180);
  }, []);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const shown = Keyboard.addListener("keyboardDidShow", reveal);
    return () => {
      shown.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [reveal]);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  }, []);
  return { scroll: { ref, onScroll, scrollEventThrottle: 16 }, reveal };
}
