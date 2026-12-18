"use client";

import { useEffect } from "react";

/**
 * Registers the service worker (public/sw.js) in production builds. During `next dev` the build
 * files change on every edit, so any worker left over from a production run is removed instead.
 */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => void r.unregister()));
      return;
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error: unknown) => console.warn("[pwa] service worker registration failed", error));
  }, []);

  return null;
}
