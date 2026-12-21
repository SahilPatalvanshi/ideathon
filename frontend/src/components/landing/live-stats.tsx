"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

interface PlatformStats {
  shops: number;
  items: number;
  live_offers: number;
  areas: number;
}

const ROWS: { key: keyof PlatformStats; label: string; hint: string }[] = [
  { key: "shops", label: "Local shops", hint: "with a page, map pin and catalog" },
  { key: "items", label: "Products and services", hint: "searchable in one place" },
  { key: "live_offers", label: "Offers live today", hint: "expired ones disappear on their own" },
  { key: "areas", label: "Areas covered", hint: "from Satellite to Maninagar" },
];

const fmt = new Intl.NumberFormat("en-IN");

/** Live counts from /api/public/stats (spec 009 FR-004). Hidden if the backend can't be reached. */
export function LiveStats() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    api<PlatformStats>("/public/stats", {}, false)
      .then((s) => alive && setStats(s))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  if (failed) return null;

  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="AasPass today">
      {ROWS.map(({ key, label, hint }) => (
        <li key={key} className="flex flex-col gap-3 rounded-[1.25rem] bg-card p-5 shadow-[0_0.5rem_1.5rem_var(--nav-shadow)] sm:p-6">
          {stats ? (
            <p className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">{fmt.format(stats[key])}</p>
          ) : (
            <Skeleton className="h-9 w-20 rounded-lg sm:h-10" />
          )}
          <div>
            <p className="font-semibold">{label}</p>
            <p className="text-sm text-muted-foreground">{hint}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
