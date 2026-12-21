import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export type RevealVariant = "up" | "left" | "right" | "scale" | "fade";

interface RevealProps {
  children: ReactNode;
  variant?: RevealVariant;
  /** Delay in milliseconds before the transition or animation starts. */
  delay?: number;
  className?: string;
  /** Trigger only once when entering the viewport. */
  once?: boolean;
  /** Animate immediately on mount (for above-the-fold hero content). */
  immediate?: boolean;
}

const IMMEDIATE_CLASS: Record<RevealVariant, string> = {
  up: "motion-in-up",
  left: "motion-in-left",
  right: "motion-in-right",
  scale: "motion-in-scale",
  fade: "motion-in-fade",
};

/**
 * Scroll-triggered, compositor-only (transform + opacity) entrance wrapper.
 * Automatically stays visible with zero motion when prefers-reduced-motion is enabled.
 */
export function Reveal({
  children,
  variant = "up",
  delay = 0,
  className,
  once = true,
  immediate = false,
}: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(immediate);

  useEffect(() => {
    if (immediate) return;

    const el = ref.current;
    if (!el) return;

    if (
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          setVisible(true);
          if (once) observer.unobserve(el);
        } else if (!once) {
          setVisible(false);
        }
      },
      {
        threshold: 0.06,
        rootMargin: "0px 0px -24px 0px",
      },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [immediate, once]);

  if (immediate) {
    return (
      <div
        className={cn(IMMEDIATE_CLASS[variant], className)}
        style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      data-reveal={variant}
      data-visible={visible ? "true" : "false"}
      className={cn("scroll-reveal", className)}
      style={delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
