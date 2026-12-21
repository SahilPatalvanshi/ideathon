/** OpenFreeMap's free, key-less light street style, shared by every map in the app (spec 004, 005). */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
/** Its dark street style, used in night mode (spec 009 US7). */
export const MAP_STYLE_DARK_URL = "https://tiles.openfreemap.org/styles/dark";

export function mapStyleUrl(dark: boolean): string {
  return dark ? MAP_STYLE_DARK_URL : MAP_STYLE_URL;
}

/** Ahmedabad and its AUDA suburbs: the only place shops can be listed for now (spec 005 FR-006). */
export const AHMEDABAD = { minLat: 22.9, maxLat: 23.17, minLng: 72.45, maxLng: 72.72 };
export const AHMEDABAD_CENTER = { latitude: 23.0225, longitude: 72.5714 };

export function inAhmedabad(latitude: number, longitude: number): boolean {
  return (
    latitude >= AHMEDABAD.minLat && latitude <= AHMEDABAD.maxLat && longitude >= AHMEDABAD.minLng && longitude <= AHMEDABAD.maxLng
  );
}
