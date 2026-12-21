"use client";

import { Loader2, LocateFixed, MapPin, Navigation, Search, SearchX } from "lucide-react";
import { useState } from "react";
import type { ChosenPlace, LocationStatus } from "@/components/nearby/use-location";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApi } from "@/hooks/use-api";
import { useDebounced } from "@/hooks/use-debounced";
import type { LatLng } from "@/lib/geo";
import type { Place } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Rounded to ~100 m so the server's cache is reused while the phone jitters. */
function reversePath(point: LatLng | null, status: LocationStatus): string | null {
  if (status !== "gps" || !point) return null;
  return `/customer/places/reverse?latitude=${point.latitude.toFixed(3)}&longitude=${point.longitude.toFixed(3)}`;
}

/** Place search results. `base` is the role's places API: customers and shopkeepers each have one. */
export function SearchResults({
  query,
  onPick,
  base = "/customer/places",
}: {
  query: string;
  onPick: (place: Place) => void;
  base?: string;
}) {
  const debounced = useDebounced(query.trim(), 400);
  const path = debounced.length >= 2 ? `${base}/search?q=${encodeURIComponent(debounced)}` : null;
  const { data, error, loading } = useApi<Place[]>(path);
  const typing = query.trim() !== debounced;

  if (query.trim().length < 2) {
    return <p className="px-1 text-sm text-muted-foreground">Type an area, landmark or city, like &ldquo;Satellite&rdquo; or &ldquo;CG Road&rdquo;.</p>;
  }
  if (error) return <p role="alert" className="px-1 text-sm text-destructive">{error.message}</p>;
  if (!data || typing || loading) {
    return (
      <p className="inline-flex items-center gap-2 px-1 text-sm text-muted-foreground" aria-live="polite">
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Searching…
      </p>
    );
  }
  if (data.length === 0) {
    return (
      <p className="inline-flex items-center gap-2 px-1 text-sm text-muted-foreground" aria-live="polite">
        <SearchX className="size-4" aria-hidden="true" /> No places found. Try a nearby landmark or the city name.
      </p>
    );
  }
  return (
    <ul className="grid max-h-72 gap-1 overflow-y-auto" aria-label="Places">
      {data.map((place) => (
        <li key={`${place.latitude},${place.longitude},${place.label}`}>
          <button
            type="button"
            onClick={() => onPick(place)}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
          >
            <MapPin className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{place.label.split(", ")[0]}</span>
              <span className="block truncate text-xs text-muted-foreground">{place.label.split(", ").slice(1).join(", ")}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** "Your area: Satellite, Ahmedabad · Change", with a dialog to search for another area. */
export function AreaPicker({
  status,
  point,
  label,
  onChoose,
  onLocateMe,
  variant = "card",
}: {
  /** "pill": a compact chip that floats on the full-screen map (spec 011). */
  variant?: "card" | "pill";
  status: LocationStatus;
  point: LatLng | null;
  label: string | null;
  onChoose: (place: ChosenPlace) => void;
  onLocateMe: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const reverse = useApi<Place>(reversePath(point, status));

  const gpsLabel = reverse.data && status === "gps" ? reverse.data.label : null;
  const shown =
    status === "manual"
      ? label
      : status === "gps"
        ? (gpsLabel ?? (reverse.error ? "Your current location" : null))
        : status === "locating"
          ? null
          : "Not set";
  const note =
    status === "gps" ? "Current location" : status === "manual" ? "Chosen by you" : status === "locating" ? "Finding you…" : "Pick an area to see distances";

  function pick(place: Place) {
    onChoose({ latitude: place.latitude, longitude: place.longitude, label: place.label });
    setOpen(false);
    setQuery("");
  }

  return (
    <>
      {variant === "pill" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-11 min-w-0 max-w-full items-center gap-2 rounded-full border bg-card/95 pl-1.5 pr-4 text-left shadow-md backdrop-blur outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={`Your area: ${shown ?? "finding you"}. Change area`}
        >
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full",
              status === "gps" || status === "manual" ? "bg-map text-map-foreground" : "bg-muted text-muted-foreground",
            )}
          >
            {status === "manual" ? <MapPin className="size-4" aria-hidden="true" /> : <Navigation className="size-4" aria-hidden="true" />}
          </span>
          <span className="min-w-0" aria-live="polite">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{note}</span>
            <span className="block truncate text-sm font-bold leading-tight">{shown ?? "Finding you…"}</span>
          </span>
        </button>
      ) : (
      <div className="flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-xs">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full",
            status === "gps" || status === "manual" ? "bg-blue-100 text-map dark:bg-blue-500/15" : "bg-muted text-muted-foreground",
          )}
        >
          {status === "manual" ? <MapPin className="size-5" aria-hidden="true" /> : <Navigation className="size-5" aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-xs font-medium text-muted-foreground">Your area · {note}</p>
          {shown ? (
            <p className="truncate font-semibold">{shown}</p>
          ) : (
            <span className="mt-1 block h-4 w-40 animate-pulse rounded bg-muted motion-reduce:animate-none" aria-label="Loading area" />
          )}
        </div>
        <Button variant="outline" className="h-10 shrink-0" onClick={() => setOpen(true)}>
          Change
        </Button>
      </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Choose your area</DialogTitle>
            <DialogDescription>We show shops and distances around this place.</DialogDescription>
          </DialogHeader>

          <Button
            variant="outline"
            className="h-11 justify-start gap-3"
            onClick={() => {
              onLocateMe();
              setOpen(false);
            }}
          >
            <LocateFixed className="text-map" aria-hidden="true" /> Use my current location
          </Button>

          <div className="grid gap-2">
            <Label htmlFor="area-search" className="text-sm font-semibold">
              Search for an area
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="area-search"
                type="search"
                autoComplete="off"
                placeholder="e.g. Satellite, Ahmedabad"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-11 rounded-xl pl-9 text-base sm:text-sm"
                maxLength={100}
              />
            </div>
          </div>

          <SearchResults query={query} onPick={pick} />
          <p className="text-[11px] text-muted-foreground">Place names © OpenStreetMap contributors</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
