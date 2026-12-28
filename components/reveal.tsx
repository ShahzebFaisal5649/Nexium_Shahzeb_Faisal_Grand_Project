"use client";
import { useEffect, useRef } from "react";

/** Fades a block in when it scrolls into view. */
export function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    // Anything already on screen is left alone, so there is no flash on load.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    el.classList.add("reveal-wait");
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        el.classList.replace("reveal-wait", "reveal-done");
        seen.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return <div ref={ref} className={className} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}
