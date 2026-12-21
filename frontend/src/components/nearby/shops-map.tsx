"use client";

/**
 * The in-app map: a clean, light street map (like a normal Google map) drawn by MapLibre GL from
 * OpenFreeMap's free vector tiles and "liberty" style (no key, no account). Area, road and place
 * names come with the style. Loaded only in the browser (next/dynamic with ssr: false) because
 * MapLibre needs WebGL and `window`.
 *
 * Moves: a smooth flight whenever the searched area changes, gentle pans when a pin is picked.
 * The compass button tilts the map to show 3D buildings. Reduced motion gets jumps instead.
 */

import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl, { type LngLatBoundsLike, type Map as MlMap, type Marker } from "maplibre-gl";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import type { LatLng } from "@/lib/geo";
import { mapStyleUrl } from "@/lib/map-style";
import type { MapBounds, NearbyShop } from "@/lib/types";

/** Whole-country view, used only before we know where to look. */
const FALLBACK_VIEW = { center: [79.0, 22.5] as [number, number], zoom: 4 };

/** Average walking pace (~4.8 km/h). Distances are straight-line, so walk times are estimates. */
const WALK_M_PER_MIN = 80;
/** Walk times are shown under pins only up to this far (and on the picked pin), to keep the map clear. */
const WALK_LABEL_MAX_M = 2000;

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function walkTime(metres: number | null): string | null {
  if (metres === null) return null;
  const mins = Math.max(1, Math.round(metres / WALK_M_PER_MIN));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}

function pinLabel(shop: NearbyShop): string {
  if (shop.max_discount) return `${shop.max_discount}% OFF`;
  if (shop.active_offer_count > 0) return "OFFER";
  return "";
}

const STORE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20"/></svg>';
const WALK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="m7 21 3-6"/><path d="m16 21-2-4-3-3 1-6"/><path d="M6 12l2-5 4-1 3 3 3 1"/></svg>';

/** A focusable pin. Only fixed strings and numbers go into innerHTML; the name goes in aria-label. */
function pinElement(shop: NearbyShop): HTMLButtonElement {
  const label = pinLabel(shop);
  const walk = walkTime(shop.distance_m);
  const el = document.createElement("button");
  el.type = "button";
  const near = shop.distance_m !== null && shop.distance_m <= WALK_LABEL_MAX_M;
  el.className = near ? "shop-pin-anchor shop-pin-anchor--near" : "shop-pin-anchor";
  el.dataset.shopId = String(shop.id);
  el.setAttribute(
    "aria-label",
    [shop.name, label && label.toLowerCase(), walk && `about ${walk} walk`].filter(Boolean).join(", "),
  );
  el.innerHTML = `<div class="shop-pin${label ? " shop-pin--offer" : ""}"><span class="shop-pin__body">${STORE_SVG}${
    label ? `<span class="shop-pin__label">${label}</span>` : ""
  }</span></div>${walk ? `<span class="shop-pin__walk">${WALK_SVG}${walk}</span>` : ""}`;
  return el;
}

function userElement(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "shop-pin-anchor shop-pin-anchor--user";
  el.innerHTML =
    '<div class="user-dot" aria-hidden="true"><span class="user-dot__halo"></span><span class="user-dot__core"></span></div>';
  return el;
}

/** The search radius as a 96-sided polygon (good enough on screen at any zoom). */
function circlePolygon(center: LatLng, radius: number): GeoJSON.Feature<GeoJSON.Polygon> {
  const R = 6_371_008.8;
  const lat = (center.latitude * Math.PI) / 180;
  const lng = (center.longitude * Math.PI) / 180;
  const d = radius / R;
  const ring: [number, number][] = [];
  for (let i = 0; i <= 96; i++) {
    const brg = (i / 96) * 2 * Math.PI;
    const lat2 = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(brg));
    const lng2 = lng + Math.atan2(Math.sin(brg) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(lat2));
    ring.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}

function circleBounds(center: LatLng, radius: number): LngLatBoundsLike {
  const dLat = (radius / 111_320) * 1.0;
  const dLng = radius / (111_320 * Math.cos((center.latitude * Math.PI) / 180));
  return [
    [center.longitude - dLng, center.latitude - dLat],
    [center.longitude + dLng, center.latitude + dLat],
  ];
}

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

/** Labels and pins stay above the search radius: insert it below the first label layer. */
function firstSymbolLayer(map: MlMap): string | undefined {
  return map.getStyle().layers.find((l) => l.type === "symbol")?.id;
}

/** Add the search radius to OpenFreeMap's light "liberty" style (Google-Maps-like, labels included). */
function addRadiusLayers(map: MlMap) {
  if (map.getSource("radius")) return;
  const below = firstSymbolLayer(map);
  map.addSource("radius", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#2563eb", "fill-opacity": 0.07 } }, below);
  map.addLayer(
    {
      id: "radius-line",
      type: "line",
      source: "radius",
      paint: { "line-color": "#1d4ed8", "line-width": 1.6, "line-dasharray": [3, 3], "line-opacity": 0.8 },
    },
    below,
  );
}

export default function ShopsMap({
  point,
  radius,
  shops,
  selectedId,
  onSelect,
  onMapClick,
  recenterKey,
  bounds = null,
}: {
  point: LatLng | null;
  radius: number;
  /** "In the city" mode (spec 017): fit the whole city and skip the radius circle. */
  bounds?: MapBounds | null;
  shops: NearbyShop[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onMapClick: () => void;
  /** Bump to re-fit the view (the "my location" button). */
  recenterKey: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // Bumped each time a style finishes loading, so map data is put back after a day/night swap.
  const [styleTick, setStyleTick] = useState(0);
  const dark = useTheme().resolvedTheme === "dark";
  const darkRef = useRef(dark);
  const shownDark = useRef(dark);

  // Latest callbacks for listeners that live as long as the map.
  const handlers = useRef({ onSelect, onMapClick });
  useEffect(() => {
    handlers.current = { onSelect, onMapClick };
  });

  // Where the map should open; later moves are made by the effects below.
  const start = useRef(point);

  // One fresh map per mount. Next.js keeps visited pages mounted and re-runs effects when they
  // are shown again (Cache Components), so this must tear down cleanly and build again.
  useEffect(() => {
    const container = box.current;
    if (!container) return;
    let instance: MlMap;
    try {
      instance = new maplibregl.Map({
        container,
        style: mapStyleUrl(darkRef.current),
        center: start.current ? [start.current.longitude, start.current.latitude] : FALLBACK_VIEW.center,
        zoom: start.current ? 11 : FALLBACK_VIEW.zoom,
        pitch: 0,
        maxPitch: 75,
        attributionControl: { compact: true },
        canvasContextAttributes: { antialias: true },
      });
    } catch {
      Promise.resolve().then(() => setFailed(true)); // no WebGL on this device
      return;
    }
    instance.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-left");
    instance.on("style.load", () => {
      addRadiusLayers(instance);
      setReady(true);
      setStyleTick((t) => t + 1);
    });
    instance.on("click", (e) => {
      if ((e.originalEvent.target as Element | null)?.closest?.(".shop-pin-anchor")) return;
      handlers.current.onMapClick();
    });
    Promise.resolve().then(() => setMap(instance));
    return () => {
      setMap(null);
      setReady(false);
      instance.remove();
    };
  }, []);

  // The search radius on the ground.
  useEffect(() => {
    if (!map || !ready) return;
    const source = map.getSource("radius") as maplibregl.GeoJSONSource | undefined;
    source?.setData(point && !bounds ? circlePolygon(point, radius) : EMPTY);
  }, [map, ready, point, radius, styleTick, bounds]);

  // Day and night: swap the street style live. Pins are DOM markers and stay put.
  useEffect(() => {
    darkRef.current = dark;
    if (!map || shownDark.current === dark) return;
    shownDark.current = dark;
    map.setStyle(mapStyleUrl(dark), { diff: false });
  }, [map, dark]);

  // "You are here".
  useEffect(() => {
    if (!map || !point) return;
    const marker = new maplibregl.Marker({ element: userElement() }).setLngLat([point.longitude, point.latitude]).addTo(map);
    return () => {
      marker.remove();
    };
  }, [map, point]);

  // Shop pins: rebuilt when the results change, restyled when the selection changes.
  const pins = useRef(new Map<number, Marker>());
  useEffect(() => {
    if (!map) return;
    const made = new Map<number, Marker>();
    for (const shop of shops) {
      const el = pinElement(shop);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        handlers.current.onSelect(shop.id);
      });
      made.set(shop.id, new maplibregl.Marker({ element: el }).setLngLat([shop.longitude, shop.latitude]).addTo(map));
    }
    pins.current = made;
    return () => {
      for (const marker of made.values()) marker.remove();
    };
  }, [map, shops]);

  useEffect(() => {
    for (const [id, marker] of pins.current) {
      const el = marker.getElement();
      const on = id === selectedId;
      el.querySelector(".shop-pin")?.classList.toggle("shop-pin--selected", on);
      el.classList.toggle("shop-pin-anchor--selected", on);
      el.setAttribute("aria-pressed", String(on));
    }
  }, [selectedId, shops, map]);

  // Fly to the search area whenever the search itself changes (not when a pin is picked).
  const fitKey = bounds
    ? `city:${bounds.min_lat},${bounds.min_lng},${bounds.max_lat},${bounds.max_lng},${recenterKey}`
    : point
    ? `${point.latitude},${point.longitude},${radius},${recenterKey}`
    : `all:${shops.length ? shops.map((s) => s.id).join(",") : "none"},${recenterKey}`;
  const lastPoint = useRef<string | null>(null);
  useEffect(() => {
    if (!map) return;
    const pointKey = point ? `${point.latitude},${point.longitude}` : null;
    const newArea = pointKey !== lastPoint.current;
    lastPoint.current = pointKey;

    let fit: LngLatBoundsLike | null = null;
    if (bounds) fit = [[bounds.min_lng, bounds.min_lat], [bounds.max_lng, bounds.max_lat]];
    else if (point) fit = circleBounds(point, radius);
    else if (shops.length > 0) {
      const b = new maplibregl.LngLatBounds();
      for (const s of shops) b.extend([s.longitude, s.latitude]);
      fit = b;
    }
    if (!fit) return;

    const camera = map.cameraForBounds(fit, { padding: 40, maxZoom: 16 });
    if (!camera) return;
    // North up and flat, like a normal street map (the compass button tilts it to see 3D buildings).
    const target = { ...camera, bearing: 0, pitch: 0 };

    if (reducedMotion()) map.jumpTo(target);
    else if (newArea) {
      // A smooth flight: up, across and down onto the new area.
      map.flyTo({ ...target, duration: 3200, curve: 1.7, essential: false });
    } else {
      map.easeTo({ ...target, duration: 1100 });
    }
    // Re-fit only when the search changes, so picking a pin doesn't reset the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);

  // Bring a picked shop into view when it is near the edge.
  useEffect(() => {
    if (!map || selectedId === null) return;
    const shop = shops.find((s) => s.id === selectedId);
    if (!shop) return;
    const { x, y } = map.project([shop.longitude, shop.latitude]);
    const { clientWidth: w, clientHeight: h } = map.getContainer();
    const inside = x > w * 0.2 && x < w * 0.8 && y > h * 0.3 && y < h * 0.85;
    if (!inside) {
      const to = { center: [shop.longitude, shop.latitude] as [number, number] };
      if (reducedMotion()) map.jumpTo(to);
      else map.easeTo({ ...to, duration: 900 });
    }
  }, [map, selectedId, shops]);

  if (failed) {
    return (
      <div className="flex size-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
        This device can&apos;t draw the 3D map. The shop list still works.
      </div>
    );
  }
  return <div ref={box} className="shops-map size-full" />;
}
