"use client";

import { ArrowDown, ArrowUp, Bot, CheckCircle2, CircleAlert, Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorState, formatDate, PageHeader } from "@/components/dashboard-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/hooks/use-api";
import { ApiError, put } from "@/lib/api";
import type { AiProvider, AiSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

const PATH = "/admin/ai-settings";
const MAX_MODELS = 5;

/** A row being edited: the model names stay as typed until saved. */
type Draft = AiProvider & { text: string };

const toDraft = (s: AiSettings): Draft[] => s.providers.map((p) => ({ ...p, text: p.models.join(", ") }));
const names = (text: string) => text.split(",").map((n) => n.trim()).filter(Boolean);
const same = (a: Draft[], b: Draft[]) =>
  JSON.stringify(a.map((d) => [d.provider, d.enabled, names(d.text)])) ===
  JSON.stringify(b.map((d) => [d.provider, d.enabled, names(d.text)]));

function problem(rows: Draft[]): string | null {
  if (!rows.some((r) => r.enabled)) return "Keep at least one service on.";
  for (const r of rows) {
    const n = names(r.text);
    if (n.length === 0) return `Give ${r.label} at least one model.`;
    if (n.length > MAX_MODELS) return `${r.label}: at most ${MAX_MODELS} models.`;
    if (n.some((x) => !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/.test(x)))
      return `${r.label}: model names may only use letters, digits and . : / _ -`;
  }
  return null;
}

function roleOf(rows: Draft[], index: number): string | null {
  const on = rows.filter((r) => r.enabled && r.ready);
  const at = on.indexOf(rows[index]!);
  if (at < 0) return null;
  return at === 0 ? "Main" : on.length > 2 ? `Fallback ${at}` : "Fallback";
}

/** Admin page: which AI services answer the customers' chat, in which order, with which models (spec 014). */
export function AiSettingsPage() {
  const { data, error, reload, setData } = useApi<AiSettings>(PATH);
  const [draft, setDraft] = useState<{ from: AiSettings; rows: Draft[] } | null>(null);
  const [saving, setSaving] = useState(false);

  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (!data) {
    return (
      <div className="grid gap-3" aria-busy="true">
        <Skeleton className="h-16 w-2/3" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}
      </div>
    );
  }

  const saved = toDraft(data);
  const rows = draft?.from === data ? draft.rows : saved;
  const change = (next: Draft[]) => setDraft({ from: data, rows: next });
  const edit = (i: number, part: Partial<Draft>) => change(rows.map((r, j) => (j === i ? { ...r, ...part } : r)));
  const move = (i: number, by: -1 | 1) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    change(next);
  };
  const dirty = !same(rows, saved);
  const issue = problem(rows);
  const nothingReady = !rows.some((r) => r.enabled && r.ready);

  async function save() {
    if (issue) return;
    setSaving(true);
    try {
      const out = await put<AiSettings>(PATH, {
        providers: rows.map((r) => ({ provider: r.provider, enabled: r.enabled, models: names(r.text) })),
      });
      setData(out);
      setDraft(null);
      toast.success("Saved. The next question uses these settings.");
    } catch (err) {
      const first = err instanceof ApiError ? (err.issues[0]?.msg ?? err.message) : "Couldn't save the settings";
      toast.error(first);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-4 pb-24">
      <PageHeader
        eyebrow="Admin"
        title="AI assistant"
        description="Choose which AI answers the customers' chat. The first service that is on answers; if it is busy or down, the next one takes the same question."
      />

      <p className="text-sm text-muted-foreground">
        {data.customised
          ? `Last saved${data.updated_by ? ` by ${data.updated_by}` : ""}${data.updated_at ? ` on ${formatDate(data.updated_at)}` : ""}.`
          : "Not changed yet: this is the order from the server's .env file."}{" "}
        Keys and the Ollama address stay in .env and can&apos;t be changed here.
      </p>

      <ol className="grid gap-3" aria-label="Services, in the order they are tried">
        {rows.map((r, i) => {
          const role = roleOf(rows, i);
          const id = `ai-models-${r.provider}`;
          return (
            <li key={r.provider}>
              <Card className={cn("gap-4 p-4 sm:p-5", !r.enabled && "bg-muted/40")}>
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Bot className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-heading text-lg font-bold">{r.label}</h2>
                      {role && <Badge variant={role === "Main" ? "default" : "secondary"}>{role}</Badge>}
                    </div>
                    <p className={cn("mt-0.5 flex items-center gap-1.5 text-sm", r.ready ? "text-muted-foreground" : "text-destructive")}>
                      {r.ready ? (
                        <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
                      )}
                      <span className="min-w-0 break-words">
                        {r.provider === "ollama"
                          ? r.ready
                            ? `Runs on our server at ${r.address}`
                            : "No OLLAMA_URL in .env"
                          : r.ready
                            ? "Key is set in .env"
                            : `No key in .env, so it is skipped`}
                      </span>
                    </p>
                  </div>
                  <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm font-medium">
                    <Switch checked={r.enabled} onCheckedChange={(on) => edit(i, { enabled: on })} />
                    {r.enabled ? "On" : "Off"}
                    <span className="sr-only"> — {r.label}</span>
                  </label>
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor={id} className="text-sm font-medium">
                    Models, tried in this order
                  </label>
                  <Input
                    id={id}
                    value={r.text}
                    onChange={(e) => edit(i, { text: e.target.value })}
                    spellCheck={false}
                    autoComplete="off"
                    className="h-11 font-mono text-sm"
                    aria-describedby={`${id}-hint`}
                  />
                  <p id={`${id}-hint`} className="text-xs text-muted-foreground">
                    Separate names with commas, up to {MAX_MODELS}. Default: {r.default_models.join(", ") || "none"}
                    {r.provider === "ollama" && ". Pull the model on the server first (ollama pull …)."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" className="h-11" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${r.label} up`}>
                    <ArrowUp aria-hidden="true" /> Up
                  </Button>
                  <Button variant="outline" className="h-11" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${r.label} down`}>
                    <ArrowDown aria-hidden="true" /> Down
                  </Button>
                  {names(r.text).join(",") !== r.default_models.join(",") && (
                    <Button variant="ghost" className="h-11" onClick={() => edit(i, { text: r.default_models.join(", ") })}>
                      <RotateCcw aria-hidden="true" /> Default models
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      {nothingReady && !issue && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          None of the services that are on is set up, so customers will be told the assistant is busy.
        </p>
      )}

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center gap-3 rounded-2xl border bg-card/95 p-3 shadow-lg backdrop-blur lg:bottom-4">
        <p role="status" className={cn("min-w-0 flex-1 text-sm", issue ? "text-destructive" : "text-muted-foreground")}>
          {issue ?? (dirty ? "You have changes that are not saved." : "Everything is saved.")}
        </p>
        {dirty && (
          <Button variant="ghost" className="h-11" onClick={() => setDraft(null)} disabled={saving}>
            Undo changes
          </Button>
        )}
        <Button className="h-11" onClick={() => void save()} disabled={!dirty || !!issue || saving}>
          {saving && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />} Save
        </Button>
      </div>
    </div>
  );
}
