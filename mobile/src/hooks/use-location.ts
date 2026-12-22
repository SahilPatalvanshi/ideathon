import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import { roundCoord } from "@/lib/format";

export interface LatLng {
  latitude: number;
  longitude: number;
}

/**
 * - gps: the phone (or browser) gave the customer's position
 * - manual: the customer picked an area themselves
 */
export type LocationStatus = "locating" | "gps" | "manual" | "denied" | "unavailable";

export interface ChosenPlace extends LatLng {
  label: string;
}

interface LocationState {
  status: LocationStatus;
  point: LatLng | null;
  label: string | null;
}

const MESSAGES: Record<"denied" | "unavailable", string> = {
  denied: "Location access is off, so we can't tell where you are.",
  unavailable: "We couldn't find your location right now.",
};

export function locationMessage(status: LocationStatus): string | null {
  return status === "denied" || status === "unavailable" ? MESSAGES[status] : null;
}

// Kept for as long as the app is open (the website keeps them per browser tab).
let chosen: ChosenPlace | null = null;
let last: LatLng | null = null;

/** The last known location, so the shop page can show the distance without asking again. */
export function lastLocation(): LatLng | null {
  return last;
}

/** Keep a position found outside `useLocation`, e.g. from the chat. */
export function rememberLocation(point: LatLng): void {
  last = point;
}

/**
 * Where to search from: the area the customer picked, else the phone's position, asked once.
 * `chooseArea` and `locateMe` switch between the two.
 */
export function useLocation() {
  const [state, setState] = useState<LocationState>(() =>
    chosen
      ? { status: "manual", point: { latitude: chosen.latitude, longitude: chosen.longitude }, label: chosen.label }
      : { status: "locating", point: null, label: null },
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (chosen) return;
    let cancelled = false;
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== "granted") {
          if (!cancelled) setState({ status: "denied", point: null, label: null });
          return;
        }
        const pos =
          (await Location.getLastKnownPositionAsync({ maxAge: 60_000 }).catch(() => null)) ??
          (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        const point = { latitude: roundCoord(pos.coords.latitude), longitude: roundCoord(pos.coords.longitude) };
        last = point;
        if (!cancelled) setState({ status: "gps", point, label: null });
      } catch {
        if (!cancelled) setState({ status: "unavailable", point: null, label: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  /** Ask for the position again (and forget a picked area). */
  const locateMe = useCallback(() => {
    chosen = null;
    setState((s) => ({ ...s, status: "locating" }));
    setAttempt((n) => n + 1);
  }, []);

  /** Search from an area the customer picked. */
  const chooseArea = useCallback((place: ChosenPlace) => {
    chosen = place;
    const point = { latitude: place.latitude, longitude: place.longitude };
    last = point;
    setState({ status: "manual", point, label: place.label });
  }, []);

  return { ...state, locateMe, chooseArea };
}
