"use client";

/**
 * A small map with one draggable pin, for a shopkeeper to place their shop (spec 005 US1).
 * Browser-only (MapLibre needs WebGL), so it is loaded with next/dynamic and ssr: false.
 * Tapping the map moves the pin there too, which is easier than dragging on a phone.
 */

import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl, { type Map as MlMap, type Marker } from "maplibre-gl";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import type { LatLng } from "@/lib/geo";
import { AHMEDABAD, AHMEDABAD_CENTER, applyNightColours, mapStyleUrl } from "@/lib/map-style";

export default function LocationMap({
  point,
  onMove,
  readOnly = false,
}: {
  point: LatLng | null;
  onMove?: (point: LatLng) => void;
  /** Only show where the shop is (My shop details view): no tapping or dragging. */
  readOnly?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const moveRef = useRef(onMove);
  const [failed, setFailed] = useState(false);
  const dark = useTheme().resolvedTheme === "dark";
  const darkRef = useRef(dark);
  const shownDark = useRef(dark);

  // Day and night: swap the street style live (spec 009 US7). The pin is a DOM marker and stays.
  useEffect(() => {
    darkRef.current = dark;
    if (!map.current || shownDark.current === dark) return;
    shownDark.current = dark;
    map.current.setStyle(mapStyleUrl(dark), { diff: false });
  }, [dark]);

  useEffect(() => {
    moveRef.current = onMove;
  }, [onMove]);

  useEffect(() => {
    if (!box.current) return;
    let instance: MlMap;
    try {
      const start = point ?? AHMEDABAD_CENTER;
      instance = new maplibregl.Map({
        container: box.current,
        style: mapStyleUrl(darkRef.current),
        center: [start.longitude, start.latitude],
        zoom: point ? 15 : 11,
        // Keep the view around Ahmedabad, with some room to pan.
        maxBounds: [
          [AHMEDABAD.minLng - 0.15, AHMEDABAD.minLat - 0.12],
          [AHMEDABAD.maxLng + 0.15, AHMEDABAD.maxLat + 0.12],
        ],
        attributionControl: { compact: true },
      });
    } catch {
      Promise.resolve().then(() => setFailed(true)); // no WebGL on this device
      return;
    }
    instance.on("style.load", () => applyNightColours(instance));
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
    const pin = new maplibregl.Marker({ color: getComputedStyle(document.documentElement).getPropertyValue("--offer-ink").trim() || "#c8420c", draggable: !readOnly });
    if (!readOnly) {
      pin.on("dragend", () => {
        const { lat, lng } = pin.getLngLat();
        moveRef.current?.({ latitude: lat, longitude: lng });
      });
      instance.on("click", (e) => {
        pin.setLngLat(e.lngLat).addTo(instance);
        moveRef.current?.({ latitude: e.lngLat.lat, longitude: e.lngLat.lng });
      });
    }
    map.current = instance;
    marker.current = pin;
    return () => {
      instance.remove();
      map.current = null;
      marker.current = null;
    };
    // The map is created once; later points are applied by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const instance = map.current;
    const pin = marker.current;
    if (!instance || !pin || !point) return;
    const current = pin.getLngLat?.();
    const same = current && Math.abs(current.lat - point.latitude) < 1e-7 && Math.abs(current.lng - point.longitude) < 1e-7;
    pin.setLngLat([point.longitude, point.latitude]).addTo(instance);
    if (!same) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const target = { center: [point.longitude, point.latitude] as [number, number], zoom: Math.max(instance.getZoom(), 15) };
      if (reduce) instance.jumpTo(target);
      else instance.easeTo({ ...target, duration: 800 });
    }
  }, [point]);

  if (failed) {
    return (
      <p className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
        This device can&apos;t draw the map. Search for your area above to place the shop.
      </p>
    );
  }
  return (
    <div
      ref={box}
      className="shops-map size-full"
      role={readOnly ? "img" : "application"}
      aria-label={readOnly ? "Map showing where your shop is" : "Map: tap or drag the pin to your shop"}
    />
  );
}
