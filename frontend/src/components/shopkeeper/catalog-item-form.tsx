"use client";

import { AlertCircle, ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Field, FormAlert } from "@/components/auth/form-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { emptyTags, TagEditor, withPending } from "@/components/shopkeeper/tag-editor";
import { ApiError, patch, post } from "@/lib/api";
import type { CatalogItem, CatalogItemInput, CategoryKind, PriceType, TagLang, TagSet } from "@/lib/types";
import { cn } from "@/lib/utils";

export const MAX_ROWS = 20;

const PRICE_TYPES: { value: PriceType; label: string }[] = [
  { value: "fixed", label: "Fixed price" },
  { value: "from", label: "Starting from" },
  { value: "on_request", label: "Price on request" },
];

/** A row being edited. `key` keeps React's identity stable while rows move. */
interface EditRow {
  key: number;
  title: string;
  details: string;
}

type RowErrors = Record<number, string>;

let nextKey = 1;
const newRow = (title = "", details = ""): EditRow => ({ key: nextKey++, title, details });

/** Map FastAPI errors at ["body", "details", i, ...] to row i. */
function rowErrorsFrom(err: ApiError): RowErrors {
  const out: RowErrors = {};
  for (const issue of err.issues) {
    if (issue.loc[1] === "details" && typeof issue.loc[2] === "number") out[issue.loc[2]] = issue.msg;
  }
  return out;
}

/** Map FastAPI errors at ["body", "tags", lang, i] to that language group. */
function tagErrorsFrom(err: ApiError): Partial<Record<TagLang, string>> {
  const out: Partial<Record<TagLang, string>> = {};
  for (const issue of err.issues) {
    if (issue.loc[1] === "tags" && typeof issue.loc[2] === "string") out[issue.loc[2] as TagLang] = issue.msg;
  }
  return out;
}

/**
 * Add or edit one product or service: name, price, description, photo link and any number of
 * free-form detail rows such as Size → "7, 8, 9" (spec 005 US2, FR-010 to FR-014).
 */
export function CatalogItemForm({
  item,
  kind,
  suggestions,
  onSaved,
  onCancel,
}: {
  item: CatalogItem | null;
  kind: CategoryKind;
  suggestions: string[];
  onSaved: (item: CatalogItem) => void;
  onCancel: () => void;
}) {
  const noun = kind === "service" ? "service" : "product";
  const [name, setName] = useState(item?.name ?? "");
  const [priceType, setPriceType] = useState<PriceType>(item?.price_type ?? "fixed");
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [imageUrl, setImageUrl] = useState(item?.image_url ?? "");
  const [visible, setVisible] = useState(item?.is_visible ?? true);
  const [rows, setRows] = useState<EditRow[]>(() => (item?.details ?? []).map((r) => newRow(r.title, r.details)));
  const [tags, setTags] = useState<TagSet>(() => ({ ...emptyTags(), ...item?.tags }));
  const [pendingTags, setPendingTags] = useState<Partial<Record<TagLang, string>>>({});
  const [tagErrors, setTagErrors] = useState<Partial<Record<TagLang, string>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [rowErrors, setRowErrors] = useState<RowErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLOListElement>(null);
  const priceId = useId();

  const used = new Set(rows.map((r) => r.title.trim().toLowerCase()));
  const freeSuggestions = suggestions.filter((s) => !used.has(s.toLowerCase()));
  const full = rows.length >= MAX_ROWS;

  // Which input to focus once the rows have re-rendered: [row index, 0 = title / 1 = details].
  const pendingFocus = useRef<[number, 0 | 1] | null>(null);
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    rowsRef.current?.querySelectorAll<HTMLInputElement>("li input")[target[0] * 2 + target[1]]?.focus();
  }, [rows]);

  function focusRow(index: number) {
    pendingFocus.current = [index, 0];
  }

  function addRow(title = "") {
    if (full) return;
    pendingFocus.current = [rows.length, title ? 1 : 0];
    setRows((r) => [...r, newRow(title)]);
  }

  function update(index: number, part: "title" | "details", value: string) {
    setRows((r) => r.map((row, i) => (i === index ? { ...row, [part]: value } : row)));
    setRowErrors((e) => {
      const rest = { ...e };
      delete rest[index];
      return rest;
    });
  }

  function remove(index: number) {
    setRows((r) => r.filter((_, i) => i !== index));
    setRowErrors({});
  }

  function move(index: number, by: -1 | 1) {
    const to = index + by;
    if (to < 0 || to >= rows.length) return;
    setRows((r) => {
      const copy = [...r];
      [copy[index], copy[to]] = [copy[to]!, copy[index]!];
      return copy;
    });
    setRowErrors({});
    focusRow(to);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    const foundRows: RowErrors = {};
    if (name.trim().length < 2) found.name = `Give the ${noun} a name`;
    const amount = price.trim() === "" ? null : Number(price);
    if (priceType !== "on_request") {
      if (amount === null) found.price = "Enter a price, or choose 'Price on request'";
      else if (!Number.isFinite(amount) || amount < 0) found.price = "Enter a price of 0 or more";
    }
    rows.forEach((r, i) => {
      const t = r.title.trim();
      const d = r.details.trim();
      if (!t && !d) foundRows[i] = "This row is empty. Fill it in or remove it.";
      else if (!t) foundRows[i] = "Add a title for this row, like Size or Duration";
      else if (!d) foundRows[i] = "Add the details for this row, or remove it";
    });
    setErrors(found);
    setRowErrors(foundRows);
    if (Object.keys(found).length || Object.keys(foundRows).length) {
      setFormError("Please fix the highlighted fields.");
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }

    const body: CatalogItemInput = {
      name: name.trim(),
      price_type: priceType,
      price: priceType === "on_request" ? null : amount,
      description: description.trim() || null,
      image_url: imageUrl.trim() || null,
      details: rows.map((r) => ({ title: r.title.trim(), details: r.details.trim() })),
      is_visible: visible,
      tags: withPending(tags, pendingTags),
    };
    setSaving(true);
    setFormError(null);
    setTagErrors({});
    try {
      const saved = item
        ? await patch<CatalogItem>(`/shopkeeper/catalog/${item.id}`, body)
        : await post<CatalogItem>("/shopkeeper/catalog", body);
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setRowErrors(rowErrorsFrom(err));
        setTagErrors(tagErrorsFrom(err));
        setFormError(err.message);
      } else {
        setFormError("Couldn't save. Check your connection and try again.");
      }
      requestAnimationFrame(() => alertRef.current?.focus());
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      {formError && <FormAlert ref={alertRef} message={formError} />}

      <Field
        label={kind === "service" ? "Service name" : "Product name"}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
        maxLength={120}
        placeholder={kind === "service" ? "Haircut, full bike service, monthly membership…" : "Running shoes, kaju katli, cotton kurti…"}
      />

      <TagEditor
        name={name}
        description={description}
        tags={tags}
        onChange={setTags}
        pending={pendingTags}
        onPendingChange={setPendingTags}
        errors={tagErrors}
      />

      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-semibold">Price</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {PRICE_TYPES.map((p) => (
            <label
              key={p.value}
              className={cn(
                "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                priceType === p.value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40",
              )}
            >
              <input
                type="radio"
                name="price-type"
                value={p.value}
                checked={priceType === p.value}
                onChange={() => setPriceType(p.value)}
                className="sr-only"
              />
              {p.label}
            </label>
          ))}
        </div>
        {priceType !== "on_request" && (
          <div className="grid max-w-60 gap-2">
            <Label htmlFor={priceId} className="text-sm font-semibold">
              {priceType === "from" ? "Starting price (₹)" : "Price (₹)"}
            </Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">₹</span>
              <Input
                id={priceId}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                aria-invalid={errors.price ? true : undefined}
                aria-describedby={errors.price ? `${priceId}-error` : `${priceId}-hint`}
                className="h-11 rounded-xl bg-card pl-8 text-base sm:text-sm"
              />
            </div>
            {errors.price ? (
              <p id={`${priceId}-error`} className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                <AlertCircle className="size-3.5" aria-hidden="true" /> {errors.price}
              </p>
            ) : (
              <p id={`${priceId}-hint`} className="text-xs text-muted-foreground">0 shows as Free.</p>
            )}
          </div>
        )}
      </fieldset>

      <div className="grid gap-2">
        <Label htmlFor="item-description" className="text-sm font-semibold">
          Description <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="item-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={500}
          rows={2}
          className="rounded-xl bg-card"
        />
      </div>

      {/* Detail rows: title + details, as many as needed */}
      <fieldset className="grid gap-3">
        <legend className="text-sm font-semibold">Details</legend>
        <p className="-mt-1 text-xs text-muted-foreground">
          Add anything customers should know, one row each: {kind === "service" ? "Duration → 45 min" : "Size → 7, 8, 9, 10"}.
        </p>
        {rows.length > 0 && (
          <ol ref={rowsRef} className="grid gap-2" aria-label="Detail rows">
            <li className="hidden grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2 px-1 text-xs font-semibold text-muted-foreground sm:grid" aria-hidden="true">
              <span>Title</span>
              <span>Details</span>
              <span className="w-[8.5rem]" />
            </li>
            {rows.map((row, i) => {
              const err = rowErrors[i];
              return (
                <li key={row.key} className={cn("grid gap-1 rounded-xl p-1", err && "bg-destructive/5 ring-1 ring-destructive/40")}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
                    <Input
                      aria-label={`Row ${i + 1} title`}
                      value={row.title}
                      onChange={(e) => update(i, "title", e.target.value)}
                      maxLength={40}
                      placeholder="Title, like Size"
                      aria-invalid={err && !row.title.trim() ? true : undefined}
                      className="h-11 rounded-xl bg-card"
                    />
                    <Input
                      aria-label={`Row ${i + 1} details`}
                      value={row.details}
                      onChange={(e) => update(i, "details", e.target.value)}
                      maxLength={300}
                      placeholder="Details, like 7, 8, 9"
                      aria-invalid={err && !row.details.trim() ? true : undefined}
                      className="order-3 col-span-2 h-11 rounded-xl bg-card sm:order-none sm:col-span-1"
                    />
                    <div className="flex">
                      <Button type="button" variant="ghost" size="icon" className="size-11" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move row ${i + 1} up`}>
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="size-11" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label={`Move row ${i + 1} down`}>
                        <ArrowDown aria-hidden="true" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="size-11 text-destructive hover:text-destructive" onClick={() => remove(i)} aria-label={`Remove row ${i + 1}`}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  {err && (
                    <p className="flex items-center gap-1.5 px-1 text-xs font-medium text-destructive">
                      <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" /> {err}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => addRow()} disabled={full}>
            <Plus aria-hidden="true" /> Add row
          </Button>
          {freeSuggestions.length > 0 && !full && (
            <>
              <span className="text-xs text-muted-foreground">or add:</span>
              {freeSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addRow(s)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed px-3 text-xs font-semibold text-foreground hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Plus className="size-3" aria-hidden="true" /> {s}
                </button>
              ))}
            </>
          )}
        </div>
        {full && <p className="text-xs text-muted-foreground">You can add up to {MAX_ROWS} rows.</p>}
      </fieldset>

      <Field
        label="Photo link"
        optional
        type="url"
        inputMode="url"
        value={imageUrl}
        onChange={(e) => setImageUrl(e.target.value)}
        error={errors.image_url}
        maxLength={500}
        placeholder="https://…"
      />

      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border bg-card px-4 py-2">
        <span>
          <span className="block text-sm font-semibold">Show to customers</span>
          <span className="block text-xs text-muted-foreground">Turn off to hide it without deleting.</span>
        </span>
        <Switch checked={visible} onCheckedChange={setVisible} aria-label="Show to customers" />
      </label>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {item ? "Save changes" : `Add ${noun}`}
        </Button>
      </div>
    </form>
  );
}
