"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const WIPE_LINKS = /^\/(login|signup)?(\?.*)?$/;

/**
 * Motion of the reference pages, for the landing, login and signup pages: a ripple on every button,
 * and a colour wipe when moving between those three pages. Off when the user asks for less motion.
 */
export function PressEffects() {
  const router = useRouter();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    function onPointerDown(event: PointerEvent) {
      const button = (event.target as Element).closest<HTMLElement>("[data-slot=button]");
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const ripple = document.createElement("span");
      ripple.className = "aas-ripple";
      ripple.style.cssText = `width:${size}px;height:${size}px;left:${event.clientX - rect.left - size / 2}px;top:${event.clientY - rect.top - size / 2}px`;
      button.style.position = "relative";
      button.style.overflow = "hidden";
      button.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    }

    function wipe(x: number, y: number, out = false) {
      const el = document.createElement("div");
      el.className = out ? "aas-wipe out" : "aas-wipe";
      el.style.setProperty("--x", `${x}px`);
      el.style.setProperty("--y", `${y}px`);
      document.body.appendChild(el);
      return el;
    }

    // Capture phase: runs before next/link, which leaves a prevented click alone.
    function onClick(event: MouseEvent) {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest("a[href]");
      const href = link?.getAttribute("href");
      if (!link || !href || !WIPE_LINKS.test(href) || href.split("?")[0] === window.location.pathname) return;
      event.preventDefault();
      const rect = link.getBoundingClientRect();
      const cover = wipe(rect.left + rect.width / 2, rect.top + rect.height / 2);
      setTimeout(() => {
        router.push(href);
        setTimeout(() => {
          cover.remove();
          const reveal = wipe(window.innerWidth / 2, window.innerHeight / 2, true);
          setTimeout(() => reveal.remove(), 550);
        }, 150);
      }, 450);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("click", onClick, true);
    };
  }, [router]);

  return null;
}
