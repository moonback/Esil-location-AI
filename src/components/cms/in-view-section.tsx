"use client";

import { useEffect, useRef, type ComponentProps } from "react";

/** A <section> flagged data-inview="false" then "true" the first time it scrolls into view, so CSS entrance
    animations play when seen. Server HTML has no flag: without JS the content simply shows. */
export function InViewSection(props: ComponentProps<"section">) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.dataset.inview = "false";
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.dataset.inview = "true";
      io.disconnect();
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <section ref={ref} {...props} />;
}
