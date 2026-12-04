// Motion that answers what the user did: a number or bar glides to its new
// value (about 300 ms) when it changes, instead of jumping. Nothing moves on
// first show, and with reduced motion it always jumps straight there.
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";

const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);

export function useTween(target: number, ms = 320) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    if (reduce || current.current === target) {
      current.current = target;
      setValue(target);
      return;
    }
    const from = current.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const x = Math.min(1, (now - start) / ms);
      current.current = from + (target - from) * easeOutCubic(x);
      setValue(current.current);
      if (x < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms, reduce]);
  return reduce ? target : value;
}

const seen = new Set<string>();
/**
 * True only the first time something shows in this app session, so an opening
 * animation (the rings, the tiles settling in) plays once, not on every visit.
 */
export function useFirstShow(key: string) {
  const [first] = useState(() => !seen.has(key));
  useEffect(() => {
    seen.add(key);
  }, [key]);
  return first;
}
