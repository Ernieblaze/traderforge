"use client";

import { useEffect, useRef } from "react";
import {
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { formatBy, type NumberFormatKind } from "@/lib/format";

/**
 * Counts up to `value` on mount and springs between values on update.
 *
 * Three details that matter:
 *  - `format` is a *name*, not a function. Server Components can't pass
 *    functions to Client Components — they aren't serializable.
 *  - The server renders the final formatted string, so there's no hydration
 *    mismatch and no flash of "0" for anyone who never runs the animation.
 *  - Updates go straight to `textContent` rather than through React state, so
 *    a ticking price doesn't re-render the tree sixty times a second.
 */
export function AnimatedNumber({
  value,
  format,
  className,
}: {
  value: number;
  format: NumberFormatKind;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const spring = useSpring(0, { stiffness: 70, damping: 18, mass: 0.8 });

  useEffect(() => {
    // `jump` sets without animating — the right behavior for reduced motion.
    if (reduced) spring.jump(value);
    else spring.set(value);
  }, [value, reduced, spring]);

  useMotionValueEvent(spring, "change", (latest) => {
    if (ref.current) ref.current.textContent = formatBy(format, latest);
  });

  return (
    <span ref={ref} className={className}>
      {formatBy(format, value)}
    </span>
  );
}
