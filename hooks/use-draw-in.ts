// A 0 → 1 value that eases in over `ms` after mount, for things that draw
// themselves in (rings, bars). Jumps straight to 1 when the user asks for
// reduced motion.
import { useEffect, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";

const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);

export function useDrawIn(ms = 900, delay = 0) {
  const reduce = useReducedMotion();
  const [t, setT] = useState(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return setT(1);
    let frame = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - start) / ms));
      setT(easeOutCubic(x));
      if (x < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ms, delay, reduce]);
  return t;
}
