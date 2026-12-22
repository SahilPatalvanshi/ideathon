import type { Map as MlMap } from "maplibre-gl";

/** OpenFreeMap's free, key-less light street style, shared by every map in the app (spec 004, 005). */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
/** Its dark street style, used in night mode (spec 009 US7). */
export const MAP_STYLE_DARK_URL = "https://tiles.openfreemap.org/styles/dark";

export function mapStyleUrl(dark: boolean): string {
  return dark ? MAP_STYLE_DARK_URL : MAP_STYLE_URL;
}

/**
 * OpenFreeMap's dark style is nearly black on black, so roads, water and names are hard to see.
 * These lighter colours replace its own. Keep in step with mobile/src/components/map/map-html.ts.
 */
const NIGHT_COLOURS: [layer: string, property: string, value: string | number | undefined][] = [
  ["background", "background-color", "#1f2435"],
  ["landuse_residential", "fill-color", "#272d41"],
  ["landuse_residential", "fill-opacity", 0.7],
  ["landcover_wood", "fill-pattern", undefined],
  ["landcover_wood", "fill-color", "#1f4038"],
  ["landuse_park", "fill-color", "#1f4038"],
  ["water", "fill-color", "#17406b"],
  ["waterway", "line-color", "#17406b"],
  ["water_name", "text-color", "#9cc4f0"],
  ["water_name", "text-halo-color", "#12263d"],
  ["building", "fill-color", "#2e354c"],
  ["building", "fill-outline-color", "#3d4662"],
  ["aeroway-area", "fill-color", "#363e57"],
  ["aeroway-taxiway", "line-color", "#465070"],
  ["aeroway-runway-casing", "line-color", "#2b3146"],
  ["aeroway-runway", "line-color", "#4a5475"],
  ["road_area_pier", "fill-color", "#272d41"],
  ["road_pier", "line-color", "#272d41"],
  ["highway_path", "line-color", "#46506d"],
  ["highway_minor", "line-color", "#414a66"],
  ["highway_major_casing", "line-color", "#1a1e2c"],
  ["highway_major_inner", "line-color", "#66719a"],
  ["highway_major_subtle", "line-color", "#58628a"],
  ["highway_motorway_casing", "line-color", "#1a1e2c"],
  ["highway_motorway_inner", "line-color", "#b0935a"],
  ["highway_motorway_subtle", "line-color", "#8d7750"],
  ["railway", "line-color", "#58607a"],
  ["railway_dashline", "line-color", "#272d41"],
  ["railway_minor", "line-color", "#58607a"],
  ["railway_minor_dashline", "line-color", "#272d41"],
  ["railway_transit", "line-color", "#58607a"],
  ["railway_transit_dashline", "line-color", "#272d41"],
  ["boundary_state", "line-color", "#6b7596"],
  ["boundary_country_z0-4", "line-color", "#7d88ab"],
  ["boundary_country_z5-", "line-color", "#7d88ab"],
  ["highway_name_other", "text-color", "#c3cbdf"],
  ["highway_name_other", "text-halo-color", "#171b28"],
  ["highway_name_motorway", "text-color", "#f0dfb8"],
];

/** Call on every "style.load": makes the dark style readable. Returns false (and does nothing) on the light one. */
export function applyNightColours(map: MlMap): boolean {
  if (!map.getLayer("highway_major_inner")) return false; // only the dark style has it
  for (const [layer, property, value] of NIGHT_COLOURS) {
    if (map.getLayer(layer)) map.setPaintProperty(layer, property as Parameters<MlMap["setPaintProperty"]>[1], value);
  }
  for (const { id } of map.getStyle().layers) {
    if (!id.startsWith("place_")) continue;
    map.setPaintProperty(id, "text-color", id.startsWith("place_city") ? "#ffffff" : "#d5dbea");
    map.setPaintProperty(id, "text-halo-color", "#171b28");
    map.setPaintProperty(id, "text-halo-width", 1.4);
  }
  return true;
}

/** Ahmedabad and its AUDA suburbs: the only place shops can be listed for now (spec 005 FR-006). */
export const AHMEDABAD = { minLat: 22.9, maxLat: 23.17, minLng: 72.45, maxLng: 72.72 };
export const AHMEDABAD_CENTER = { latitude: 23.0225, longitude: 72.5714 };

export function inAhmedabad(latitude: number, longitude: number): boolean {
  return (
    latitude >= AHMEDABAD.minLat && latitude <= AHMEDABAD.maxLat && longitude >= AHMEDABAD.minLng && longitude <= AHMEDABAD.maxLng
  );
}
