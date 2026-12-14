/**
 * @file React hook animating a numeric display value smoothly toward updates
 *   via requestAnimationFrame while respecting prefers-reduced-motion.
 */

import { useEffect, useState } from "react";

/**
 * Animates a numeric value toward a target over a fixed duration.
 *
 * @param value - Target value to count toward.
 * @param duration - Animation length in milliseconds (default 900).
 * @returns The current animated value to render.
 */
export function useCountUp(value: number, duration = 900): number {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (typeof window === "undefined") {
      setDisplayValue(value);
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReducedMotion) {
      setDisplayValue(value);
      return;
    }

    const startValue = displayValue;
    const change = value - startValue;

    if (change === 0) {
      return;
    }

    let frameId = 0;
    const startTime = performance.now();

    function tick(now: number): void {
      const progress = Math.min((now - startTime) / duration, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(startValue + change * easedProgress));

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [duration, value]); // eslint-disable-line react-hooks/exhaustive-deps

  return displayValue;
}
