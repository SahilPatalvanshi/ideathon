"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * The offline page is shown by the service worker in place of whatever page was asked for, so the
 * address bar still has that page's URL. Reloading therefore opens the page the user wanted.
 */
export function OfflineReload() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);

  return (
    <Button size="lg" className="min-h-11 gap-2" onClick={() => window.location.reload()}>
      <RotateCw className="size-4" aria-hidden="true" />
      Try again
    </Button>
  );
}
