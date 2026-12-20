"use client";

import { useEffect, useRef } from "react";
import { HERO_SCENE_MARKUP } from "@/components/landing/hero-scene-markup";

/**
 * The animated shop scene. On wide screens it is drawn whole from the top-left ("meet"); on phones
 * it fills the screen and is cropped around the shop ("slice"), as in the reference page.
 */
export function HeroScene({ fit = "auto" }: { fit?: "auto" | "slice" }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 820px)");
    const apply = () =>
      ref.current?.setAttribute(
        "preserveAspectRatio",
        fit === "slice" ? "xMidYMid slice" : narrow.matches ? "xMidYMin slice" : "xMinYMin meet",
      );
    apply();
    narrow.addEventListener("change", apply);
    return () => narrow.removeEventListener("change", apply);
  }, [fit]);

  return (
    <svg
      ref={ref}
      className="scene"
      viewBox="0 0 1258 942"
      preserveAspectRatio="xMinYMin meet"
      role="img"
      aria-label="Gift boxes ride a belt, pop open to show offers, then go into a shop"
      dangerouslySetInnerHTML={{ __html: HERO_SCENE_MARKUP }}
    />
  );
}
