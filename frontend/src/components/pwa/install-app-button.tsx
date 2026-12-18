"use client";

import { Download, Share, SquarePlus } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Chromium's install event (not in the TypeScript DOM types). */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallMode = "none" | "prompt" | "ios";

/*
 * The browser can fire `beforeinstallprompt` before React has hydrated, so it is caught here at
 * module load and kept in a tiny store that components read with useSyncExternalStore.
 */
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // show our own button instead of the browser's mini-bar
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installed = true;
    notify();
  });
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone, iPod, or iPad (iPadOS reports itself as a Mac with touch). */
function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function getMode(): InstallMode {
  if (installed || isStandalone()) return "none";
  if (deferredPrompt) return "prompt";
  if (isIos()) return "ios";
  return "none";
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const standalone = window.matchMedia("(display-mode: standalone)");
  standalone.addEventListener("change", onChange);
  return () => {
    listeners.delete(onChange);
    standalone.removeEventListener("change", onChange);
  };
}

/**
 * "Install app" icon button for the top bars (spec 013). Shows only when the app can really be
 * installed: Chromium's install prompt, or the Add to Home Screen steps on iOS Safari.
 */
export function InstallAppButton() {
  const mode = useSyncExternalStore(subscribe, getMode, () => "none" as InstallMode);
  const [iosHelpOpen, setIosHelpOpen] = useState(false);

  if (mode === "none") return null;

  async function install() {
    if (mode === "ios") {
      setIosHelpOpen(true);
      return;
    }
    const prompt = deferredPrompt;
    if (!prompt) return;
    // The event can be used once. If the user says no, the browser offers it again on a later visit.
    deferredPrompt = null;
    notify();
    await prompt.prompt();
  }

  return (
    <>
      <Button variant="ghost" size="icon" aria-label="Install app" title="Install app" onClick={() => void install()}>
        <Download className="size-5" aria-hidden="true" />
      </Button>

      {mode === "ios" && (
        <Dialog open={iosHelpOpen} onOpenChange={setIosHelpOpen}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Add ShopNear to your Home Screen</DialogTitle>
              <DialogDescription>Open it like an app, full screen, with one tap.</DialogDescription>
            </DialogHeader>
            <ol className="grid gap-3 text-sm">
              <li className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                  <Share className="size-4" aria-hidden="true" />
                </span>
                <span>
                  1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                  <SquarePlus className="size-4" aria-hidden="true" />
                </span>
                <span>
                  2. Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
                </span>
              </li>
            </ol>
            <DialogFooter showCloseButton />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
