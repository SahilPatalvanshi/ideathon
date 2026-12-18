"use client";

import { useCallback, useEffect, useState } from "react";
import { type LatLng, rememberLocation, roundCoord } from "@/lib/geo";

/**
 * - gps: the browser gave the customer's position
 * - manual: the customer picked an area themselves
 */
export type LocationStatus = "locating" | "gps" | "manual" | "denied" | "unavailable" | "unsupported" | "insecure";

export interface ChosenPlace extends LatLng {
  label: string;
}

interface LocationState {
  status: LocationStatus;
  point: LatLng | null;
  /** Name of a picked area; for GPS the page looks the name up. */
  label: string | null;
}

const MESSAGES: Record<"denied" | "unavailable" | "unsupported" | "insecure", string> = {
  denied: "Location access is blocked, so we can't tell where you are.",
  unavailable: "We couldn't find your location right now.",
  unsupported: "This browser can't share your location.",
  insecure: "Browsers share your location only on a secure (https) page or on this computer itself, so it is off on this network address.",
};

export function locationMessage(status: LocationStatus): string | null {
  return status in MESSAGES ? MESSAGES[status as keyof typeof MESSAGES] : null;
}

const CHOSEN_KEY = "shopnear:chosen-area";

function readChosen(): ChosenPlace | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(CHOSEN_KEY) ?? "null") as Partial<ChosenPlace> | null;
    return p && typeof p.latitude === "number" && typeof p.longitude === "number" && typeof p.label === "string"
      ? { latitude: p.latitude, longitude: p.longitude, label: p.label }
      : null;
  } catch {
    return null;
  }
}

function writeChosen(place: ChosenPlace | null) {
  try {
    if (place) sessionStorage.setItem(CHOSEN_KEY, JSON.stringify(place));
    else sessionStorage.removeItem(CHOSEN_KEY);
  } catch {
    // Storage unavailable: the choice lasts until the page is left.
  }
}

/**
 * Where to search from: the area the customer picked (kept for this tab), else the browser's
 * position, asked once. `chooseArea` and `locateMe` switch between the two.
 */
export function useLocation() {
  const [state, setState] = useState<LocationState>({ status: "locating", point: null, label: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const set = (next: LocationState) => {
      if (!cancelled) setState(next);
    };

    // A picked area wins; "Use my current location" clears it before asking again.
    const chosen = readChosen();
    if (chosen) {
      // Reported asynchronously so the effect never sets state during render.
      Promise.resolve().then(() =>
        set({ status: "manual", point: { latitude: chosen.latitude, longitude: chosen.longitude }, label: chosen.label }),
      );
      return () => {
        cancelled = true;
      };
    }
    if (!window.isSecureContext) {
      // e.g. opened from another device as http://192.168.x.x:3000 (the LAN run)
      Promise.resolve().then(() => set({ status: "insecure", point: null, label: null }));
      return () => {
        cancelled = true;
      };
    }
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      Promise.resolve().then(() => set({ status: "unsupported", point: null, label: null }));
      return () => {
        cancelled = true;
      };
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = { latitude: roundCoord(pos.coords.latitude), longitude: roundCoord(pos.coords.longitude) };
        if (!cancelled) rememberLocation(point);
        set({ status: "gps", point, label: null });
      },
      (err) => set({ status: err.code === err.PERMISSION_DENIED ? "denied" : "unavailable", point: null, label: null }),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  /** Ask the browser for the position again (and forget a picked area). */
  const locateMe = useCallback(() => {
    writeChosen(null);
    setState((s) => ({ ...s, status: "locating" }));
    setAttempt((n) => n + 1);
  }, []);

  /** Search from an area the customer picked. */
  const chooseArea = useCallback((place: ChosenPlace) => {
    const point = { latitude: place.latitude, longitude: place.longitude };
    writeChosen(place);
    rememberLocation(point);
    setState({ status: "manual", point, label: place.label });
  }, []);

  return { ...state, locateMe, chooseArea };
}
