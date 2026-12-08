"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";

interface CounterProps {
  target: number;
  suffix?: string;
  prefix?: string;
  /** Seconds. The design system specifies 600–900 ms for the count-up pattern. */
  duration?: number;
  /** Decimals for figures like 1.5. Defaults to 0. */
  decimals?: number;
  className?: string;
}

/**
 * Count-up figure, per MASTER.md §7 "Counter": 600–900 ms, once when visible.
 * Reduced motion (or assistive tech) gets the final value immediately — the
 * animation never gates the information.
 */
export function Counter({
  target,
  suffix = "",
  prefix = "",
  duration = 0.75,
  decimals = 0,
  className,
}: CounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const reduceMotion = useReducedMotion();
  const [count, setCount] = useState(0);
  const hasAnimated = useRef(false);

  // Reduced motion publishes the final figure immediately; no animation runs.
  const value = reduceMotion ? target : count;

  useEffect(() => {
    if (reduceMotion || !isInView || hasAnimated.current) return;
    hasAnimated.current = true;

    const startTime = performance.now();
    let frame = 0;
    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Number((eased * target).toFixed(decimals)));

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      } else {
        setCount(target);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [isInView, target, duration, decimals, reduceMotion]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/**
 * Renders a display string like "525 m²", "40 m²" or "~160 locations" so the
 * numeric part can count up while the surrounding text stays static.
 * Falls back to the literal string when there is no leading number.
 */
export function CountFromText({
  text,
  duration,
  className,
}: {
  text: string;
  duration?: number;
  className?: string;
}) {
  const match = text.match(/^(\D*?)(\d+(?:[.,]\d+)?)([\s\S]*)$/);
  if (!match) return <span className={className}>{text}</span>;

  const [, prefix, numeric, rest] = match;
  const normalised = numeric.replace(",", ".");
  const decimals = normalised.includes(".") ? normalised.split(".")[1].length : 0;
  const target = Number(normalised);

  if (!Number.isFinite(target)) return <span className={className}>{text}</span>;

  // The animated digits are decorative (aria-hidden); assistive technology reads
  // the literal value once, so the figure is announced exactly as written.
  return (
    <span className={className}>
      <span aria-hidden="true">
        <Counter target={target} prefix={prefix} suffix={rest} decimals={decimals} duration={duration} />
      </span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
