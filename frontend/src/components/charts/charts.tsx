"use client";

/**
 * Small hand-written SVG/HTML charts for audience insights (spec 010). No chart library.
 *
 * Colours come from --viz-1 / --viz-2 (validated for colour-blind separation in light and dark).
 * Every chart prints its values or has a tooltip on hover and keyboard focus, and every ChartCard
 * can switch to a plain table, so nothing depends on colour or on hovering.
 */

import { BarChart3, Table2, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Bucket } from "@/lib/types";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("en-IN");
export const fmt = (n: number) => nf.format(n);
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

// ---------- Card with chart / table switch ----------

export interface TableData {
  columns: string[];
  rows: (string | number)[][];
}

export function ChartCard({
  title,
  description,
  table,
  children,
  className,
  action,
}: {
  title: string;
  description?: string;
  table: TableData;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  const headingId = useId();
  return (
    <Card className={cn("gap-4 p-5", className)} aria-labelledby={headingId} role="region">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 id={headingId} className="font-heading text-base font-bold">
            {title}
          </h3>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={showTable}
          onClick={() => setShowTable((v) => !v)}
          className="shrink-0 text-muted-foreground"
        >
          {showTable ? <BarChart3 aria-hidden="true" /> : <Table2 aria-hidden="true" />}
          {showTable ? "Chart" : "Table"}
        </Button>
      </div>
      {showTable ? <DataTable table={table} /> : children}
    </Card>
  );
}

function DataTable({ table }: { table: TableData }) {
  return (
    <div className="max-h-80 overflow-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-muted text-left">
          <tr>
            {table.columns.map((c, i) => (
              <th key={c} scope="col" className={cn("px-3 py-2 font-semibold", i > 0 && "text-right")}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r} className="border-t">
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-3 py-2 text-left font-medium">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="px-3 py-2 text-right tabular-nums">
                    {typeof cell === "number" ? fmt(cell) : cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function bucketTable(data: Bucket[], label: string): TableData {
  const total = data.reduce((s, b) => s + b.count, 0);
  return { columns: [label, "People", "Share"], rows: data.map((b) => [b.label, b.count, `${pct(b.count, total)}%`]) };
}

// ---------- Stat tile with change against the previous period ----------

export function InsightStat({
  label,
  value,
  previous,
  icon: Icon,
  iconClass,
  periodLabel,
}: {
  label: string;
  value: number;
  previous: number;
  icon: LucideIcon;
  iconClass: string;
  periodLabel: string;
}) {
  const change = previous ? Math.round(((value - previous) / previous) * 100) : null;
  const up = change !== null && change > 0;
  const down = change !== null && change < 0;
  return (
    <Card className="gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl text-white", iconClass)}>
          <Icon className="size-4.5" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
      </div>
      <p className="font-heading text-3xl font-bold tabular-nums">{fmt(value)}</p>
      <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        {change === null ? (
          <span>{value ? "New this period" : "No activity yet"}</span>
        ) : (
          <>
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold",
                up && "bg-success-soft text-success",
                down && "bg-destructive/10 text-destructive",
                !up && !down && "bg-muted",
              )}
            >
              {up && <TrendingUp className="size-3.5" aria-hidden="true" />}
              {down && <TrendingDown className="size-3.5" aria-hidden="true" />}
              <span className="sr-only">{up ? "Up" : down ? "Down" : "No change"}</span>
              {up ? "+" : ""}
              {change}%
            </span>
            <span>vs previous {periodLabel}</span>
          </>
        )}
      </p>
    </Card>
  );
}

// ---------- Horizontal bars (gender, area, interests, language) ----------

export function BarList({ data, unit = "people" }: { data: Bucket[]; unit?: string }) {
  const total = data.reduce((s, b) => s + b.count, 0);
  const max = Math.max(1, ...data.map((b) => b.count));
  if (!total) return <EmptyChart />;
  return (
    <ul className="grid gap-3">
      {data.map((b) => (
        <li key={b.key}>
          <Tooltip>
            <TooltipTrigger
              render={
                <div
                  tabIndex={0}
                  className="group grid grid-cols-[minmax(5.5rem,9rem)_1fr_auto] items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              }
            >
              <span className="truncate text-sm font-medium">{b.label}</span>
              <span className="h-3.5 overflow-hidden rounded-[4px] bg-muted/60">
                <span
                  className="block h-full rounded-r-[4px] bg-viz-1 transition-[filter,width] duration-500 group-hover:brightness-110 group-focus-visible:brightness-110"
                  style={{ width: `${(b.count / max) * 100}%`, minWidth: b.count ? 4 : 0 }}
                />
              </span>
              <span className="flex w-24 justify-end gap-2 text-sm tabular-nums">
                <strong className="font-semibold">{fmt(b.count)}</strong>
                <span className="w-9 text-right text-muted-foreground">{pct(b.count, total)}%</span>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              <strong>{fmt(b.count)}</strong> {unit} · {b.label} ({pct(b.count, total)}%)
            </TooltipContent>
          </Tooltip>
        </li>
      ))}
    </ul>
  );
}

// ---------- Vertical columns (age groups) ----------

export function ColumnChart({ data, unit = "people" }: { data: Bucket[]; unit?: string }) {
  const total = data.reduce((s, b) => s + b.count, 0);
  const max = Math.max(1, ...data.map((b) => b.count));
  if (!total) return <EmptyChart />;
  return (
    <div className="grid gap-2">
      <div className="flex h-48 items-end gap-1.5 border-b border-viz-grid sm:gap-3">
        {data.map((b) => (
          <Tooltip key={b.key}>
            <TooltipTrigger
              render={
                <div
                  tabIndex={0}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-t-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              }
            >
              <span className="text-xs font-semibold tabular-nums">{fmt(b.count)}</span>
              <span
                className="block w-full max-w-14 rounded-t-[4px] bg-viz-1 transition-[filter,height] duration-500 group-hover:brightness-110 group-focus-visible:brightness-110"
                style={{ height: `${(b.count / max) * 80}%`, minHeight: b.count ? 4 : 0 }}
              />
            </TooltipTrigger>
            <TooltipContent>
              <strong>{fmt(b.count)}</strong> {unit} aged {b.label} ({pct(b.count, total)}%)
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <div className="flex gap-1.5 sm:gap-3">
        {data.map((b) => (
          <span key={b.key} className="min-w-0 flex-1 truncate text-center text-xs text-muted-foreground">
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------- Line chart over days, with a crosshair ----------

export interface LineSeries {
  key: string;
  label: string;
  /** A CSS colour, e.g. var(--viz-1). */
  color: string;
}

export interface LinePoint {
  /** Short label for the axis, e.g. "12 Dec". */
  label: string;
  /** Long label for the tooltip, e.g. "Fri, 12 Dec". */
  full: string;
  values: Record<string, number>;
}

function niceMax(n: number): number {
  if (n <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(n));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow * 4 >= n) ?? 10;
  return step * pow * 4;
}

export function LineChart({ points, series, height = 240 }: { points: LinePoint[]; series: LineSeries[]; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = { top: 12, right: 12, bottom: 26, left: 40 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...points.flatMap((p) => series.map((s) => p.values[s.key] ?? 0))));
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const x = (i: number) => pad.left + i * step;
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const ticks = [0, max / 4, max / 2, (max * 3) / 4, max];
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(innerW / 70))));

  function pick(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * width;
    setActive(Math.min(points.length - 1, Math.max(0, Math.round((px - pad.left) / (step || 1)))));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      setActive((a) => Math.min(points.length - 1, Math.max(0, (a ?? (delta > 0 ? -1 : points.length)) + delta)));
    } else if (event.key === "Escape") {
      setActive(null);
    }
  }

  const totals = series.map((s) => points.reduce((sum, p) => sum + (p.values[s.key] ?? 0), 0));
  const summary = `${series.map((s, i) => `${s.label}: ${fmt(totals[i]!)} in total`).join(", ")}, from ${points[0]?.full ?? ""} to ${points.at(-1)?.full ?? ""}. Use the left and right arrow keys to read each day.`;
  const tip = active !== null ? points[active] : null;
  const tipLeft = active !== null ? (x(active) / width) * 100 : 0;

  return (
    <div className="grid gap-3">
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Legend">
          {series.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2">
              <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
              <span className="font-semibold tabular-nums">{fmt(totals[i]!)}</span>
            </li>
          ))}
        </ul>
      )}
      <div
        ref={box}
        className="relative rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        tabIndex={0}
        role="img"
        aria-label={summary}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block touch-pan-y select-none"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setActive(null)}
          aria-hidden="true"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--viz-grid)" strokeWidth={1} />
              <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                {fmt(Math.round(t))}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            i % labelEvery === 0 || i === points.length - 1 ? (
              i !== points.length - 1 && points.length - 1 - i < labelEvery / 2 ? null : (
                <text
                  key={p.full}
                  x={x(i)}
                  y={height - 6}
                  textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
                  className="fill-muted-foreground text-[11px]"
                >
                  {p.label}
                </text>
              )
            ) : null,
          )}
          {series.map((s) => (
            <polyline
              key={s.key}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={points.map((p, i) => `${x(i)},${y(p.values[s.key] ?? 0)}`).join(" ")}
            />
          ))}
          {active !== null && (
            <g>
              <line x1={x(active)} x2={x(active)} y1={pad.top} y2={pad.top + innerH} stroke="currentColor" className="text-muted-foreground" strokeWidth={1} strokeDasharray="3 3" />
              {series.map((s) => (
                <circle
                  key={s.key}
                  cx={x(active)}
                  cy={y(points[active]!.values[s.key] ?? 0)}
                  r={5}
                  fill={s.color}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              ))}
            </g>
          )}
        </svg>
        {tip && (
          <div
            className="pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-lg"
            style={{
              left: `${tipLeft}%`,
              transform: `translateX(${tipLeft > 60 ? "calc(-100% - 12px)" : "12px"})`,
            }}
            aria-live="polite"
          >
            <p className="mb-1 text-xs text-muted-foreground">{tip.full}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <span className="h-0.5 w-3 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                <strong className="tabular-nums">{fmt(tip.values[s.key] ?? 0)}</strong>
                <span className="text-muted-foreground">{s.label}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Empty and "not enough people" states ----------

export function EmptyChart({ message = "No activity in this period yet." }: { message?: string }) {
  return (
    <div className="grid min-h-32 place-items-center rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}

// ---------- Range picker (one row above everything it scopes) ----------

export const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;

export function RangePicker({ value, onChange }: { value: number; onChange: (days: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Date range" className="inline-flex shrink-0 rounded-full border bg-card p-1 shadow-sm">
      {RANGES.map((r) => (
        <button
          key={r.days}
          type="button"
          role="radio"
          aria-checked={value === r.days}
          onClick={() => onChange(r.days)}
          className={cn(
            "min-h-9 whitespace-nowrap rounded-full px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            value === r.days ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          Last {r.label}
        </button>
      ))}
    </div>
  );
}

/** "2026-12-12" → { label: "12 Dec", full: "Sat, 12 Dec" }, read as a calendar day (no time zone shift). */
export function dayLabels(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y!, m! - 1, d!);
  return {
    label: date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    full: date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
  };
}
