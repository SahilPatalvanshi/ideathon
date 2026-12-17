"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Eye, Lightbulb, Loader2, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, FormAlert } from "@/components/auth/form-bits";
import { ErrorState, PageHeader } from "@/components/dashboard-bits";
import { OfferCard } from "@/components/offer-reel-cards";
import { OfferTypeIcon } from "@/components/offers/offer-type-icon";
import { useMyShop } from "@/components/shopkeeper/my-shop-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { ApiError, patch, post } from "@/lib/api";
import type {
  Category,
  Offer,
  OfferDetails,
  OfferField,
  OfferIdea,
  OfferInput,
  OfferPreview,
  OfferStatus,
  OfferType,
  OfferTypeKey,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/** Form values are kept as strings while typing; converted when sent. */
type DetailValues = Record<string, string>;

function localDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isVisible(field: OfferField, values: DetailValues): boolean {
  return !field.show_when || values[field.show_when.field] === field.show_when.equals;
}

/** Turn the string form values into the JSON details the API expects. */
function toDetails(type: OfferType | undefined, values: DetailValues): OfferDetails {
  const out: OfferDetails = {};
  for (const f of type?.fields ?? []) {
    if (!isVisible(f, values)) continue;
    const raw = (values[f.name] ?? "").trim();
    if (f.kind === "bool") {
      if (raw === "true") out[f.name] = true;
      continue;
    }
    if (raw === "") continue;
    out[f.name] = ["int", "money", "percent"].includes(f.kind) && /^\d+$/.test(raw) ? Number(raw) : raw;
  }
  return out;
}

function fromDetails(details: OfferDetails): DetailValues {
  return Object.fromEntries(Object.entries(details).map(([k, v]) => [k, String(v)]));
}

function statusFor(start: string, end: string): OfferStatus {
  const today = localDate();
  if (start && start > today) return "scheduled";
  if (end && end < today) return "ended";
  return "live";
}

function TypePicker({
  types,
  value,
  onChange,
}: {
  types: OfferType[];
  value: OfferTypeKey | null;
  onChange: (key: OfferTypeKey) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">Offer type</legend>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
        {types.map((t) => {
          const checked = value === t.key;
          return (
            <label
              key={t.key}
              className={cn(
                "relative flex min-h-24 cursor-pointer flex-col gap-1.5 rounded-xl border-2 bg-card p-3 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                checked ? "border-primary bg-accent" : "border-border hover:border-primary/40",
              )}
            >
              <input
                type="radio"
                name="offer_type"
                value={t.key}
                checked={checked}
                onChange={() => onChange(t.key)}
                className="sr-only"
              />
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-lg",
                  checked ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
                )}
              >
                <OfferTypeIcon name={t.icon} />
              </span>
              <span className="text-sm font-bold leading-tight">{t.name}</span>
              <span className="text-xs leading-snug text-muted-foreground">{t.example}</span>
              {checked && (
                <span className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function DetailField({
  field,
  value,
  error,
  onChange,
}: {
  field: OfferField;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const label = field.label;
  const hint = field.help ?? undefined;

  if (field.kind === "choice") {
    return (
      <fieldset className="grid gap-2 sm:col-span-2">
        <legend className="mb-1 text-sm font-semibold">{label}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {field.options.map((o) => (
            <label
              key={o.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border-2 bg-card px-3 py-2 text-sm font-medium has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                value === o.value ? "border-primary bg-accent" : "border-border",
              )}
            >
              <input
                type="radio"
                name={field.name}
                value={o.value}
                checked={value === o.value}
                onChange={() => onChange(o.value)}
                className="size-4 accent-[var(--primary)]"
              />
              {o.label}
            </label>
          ))}
        </div>
        {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      </fieldset>
    );
  }

  if (field.kind === "bool") {
    return (
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium sm:col-span-2">
        <input
          type="checkbox"
          checked={value === "true"}
          onChange={(e) => onChange(e.target.checked ? "true" : "")}
          className="size-5 accent-[var(--primary)]"
        />
        {label}
      </label>
    );
  }

  if (field.kind === "textarea") {
    return (
      <div className="grid gap-2 sm:col-span-2">
        <Label htmlFor={`d-${field.name}`} className="text-sm font-semibold">
          {label}
          {!field.required && <span className="font-normal text-muted-foreground"> (optional)</span>}
        </Label>
        <Textarea
          id={`d-${field.name}`}
          value={value}
          placeholder={field.placeholder ?? undefined}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          rows={2}
          className="rounded-xl bg-card text-base sm:text-sm"
        />
        {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      </div>
    );
  }

  const numeric = ["int", "money", "percent"].includes(field.kind);
  return (
    <Field
      id={`d-${field.name}`}
      label={label}
      optional={!field.required}
      type={field.kind === "date" ? "date" : numeric ? "number" : "text"}
      inputMode={numeric ? "numeric" : undefined}
      min={field.min ?? undefined}
      max={field.max ?? undefined}
      step={numeric ? 1 : undefined}
      placeholder={field.placeholder ?? undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      hint={hint}
    />
  );
}

/** One-tap starting points: the common offers for the shop's category. */
function OfferIdeas({ onUse }: { onUse: (idea: OfferIdea) => void }) {
  const { shop } = useMyShop();
  const categories = useApi<Category[]>("/categories");
  const category = categories.data?.find((c) => c.id === shop?.category?.id);
  const ideas = category?.offer_ideas ?? [];
  if (ideas.length === 0) return null;
  return (
    <Card className="gap-3 bg-secondary/50 p-5">
      <div>
        <h2 className="flex items-center gap-2 font-bold">
          <Lightbulb className="size-4 text-brand" aria-hidden="true" /> Popular with {category!.name.toLowerCase()} shops
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Tap one to fill in the form, then change it to suit you.</p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {ideas.map((idea) => (
          <li key={idea.title}>
            <Button type="button" variant="outline" className="min-h-11 rounded-full bg-card" onClick={() => onUse(idea)}>
              {idea.title}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

interface FormState {
  offer_type: OfferTypeKey | null;
  values: DetailValues;
  title: string;
  description: string;
  terms: string;
  badge_text: string;
  image_url: string;
  start_date: string;
  end_date: string;
}

function OfferFormInner({ types, existing }: { types: OfferType[]; existing: Offer | null }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() =>
    existing
      ? {
          offer_type: existing.offer_type,
          values: fromDetails(existing.details),
          title: existing.title,
          description: existing.description ?? "",
          terms: existing.terms ?? "",
          badge_text: existing.badge_text ?? "",
          image_url: existing.image_url ?? "",
          start_date: existing.start_date,
          end_date: existing.end_date,
        }
      : {
          offer_type: null,
          values: {},
          title: "",
          description: "",
          terms: "",
          badge_text: "",
          image_url: "",
          start_date: localDate(),
          end_date: localDate(7),
        },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<OfferPreview | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const type = types.find((t) => t.key === form.offer_type);
  const details = useMemo(() => toDetails(type, form.values), [type, form.values]);

  // Live preview from the server, so it always matches what customers will see.
  const previewBody = form.offer_type
    ? JSON.stringify({ offer_type: form.offer_type, details, badge_text: form.badge_text, title: form.title })
    : null;
  useEffect(() => {
    if (!previewBody) return;
    const id = setTimeout(() => {
      post<OfferPreview>("/shopkeeper/offers/preview", JSON.parse(previewBody))
        .then((p) => {
          setPreview(p);
          setPreviewKey(previewBody);
        })
        .catch(() => setPreviewKey(null));
    }, 300);
    return () => clearTimeout(id);
  }, [previewBody]);
  const previewReady = preview !== null && previewKey === previewBody;

  useEffect(() => {
    if (formError) alertRef.current?.focus();
  }, [formError]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setValue = (name: string, value: string) => setForm((f) => ({ ...f, values: { ...f.values, [name]: value } }));

  /** Start from one of the category's common offers (spec 005 FR-019). */
  function applyIdea(idea: OfferIdea) {
    setForm((f) => ({ ...f, offer_type: idea.offer_type, values: fromDetails(idea.details), title: idea.title }));
    setErrors({});
    setPreview(null);
    toast.success(`Filled in "${idea.title}". Change anything you like.`);
  }

  function pickType(key: OfferTypeKey) {
    if (key === form.offer_type) return;
    // Fields of the old type don't apply to the new one.
    setForm((f) => ({ ...f, offer_type: key, values: {} }));
    setErrors({});
    setPreview(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form.offer_type) {
      setFormError("Pick an offer type first.");
      return;
    }
    setSaving(true);
    setFormError(null);
    setErrors({});
    const body: OfferInput = {
      offer_type: form.offer_type,
      details,
      title: form.title.trim(),
      description: form.description.trim(),
      terms: form.terms.trim(),
      badge_text: form.offer_type === "custom" ? form.badge_text.trim() : "",
      image_url: form.image_url.trim(),
      start_date: form.start_date,
      end_date: form.end_date,
    };
    try {
      const saved = existing
        ? await patch<Offer>(`/shopkeeper/offers/${existing.id}`, body)
        : await post<Offer>("/shopkeeper/offers", body);
      toast.success(existing ? "Offer updated" : `Offer published: ${saved.headline}`);
      router.push("/shopkeeper/offers");
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError(0, "Network error. Is the backend running?");
      setErrors(apiError.fieldErrors);
      setFormError(apiError.fieldErrors.details ?? apiError.message);
      setSaving(false);
    }
  }

  const previewOffer: Offer | null =
    type && previewReady && preview
      ? {
          id: 0,
          shop_id: 0,
          shop_name: null,
          shop_area: null,
          offer_type: type.key,
          type_name: type.name,
          type_icon: type.icon,
          title: form.title.trim() || preview.title,
          headline: preview.headline,
          summary: preview.summary,
          description: form.description || null,
          terms: form.terms || null,
          details,
          badge_text: form.badge_text || null,
          image_url: form.image_url.trim() || null,
          start_date: form.start_date,
          end_date: form.end_date,
          status: statusFor(form.start_date, form.end_date),
          is_active: statusFor(form.start_date, form.end_date) === "live",
        }
      : null;

  return (
    <>
      <PageHeader
        eyebrow="Offers"
        title={existing ? "Edit offer" : "Add an offer"}
        description="Pick the kind of offer, fill in the details and check the preview. Customers see it until the end date."
        actions={
          <Button variant="ghost" render={<Link href="/shopkeeper/offers" />} nativeButton={false}>
            <ArrowLeft aria-hidden="true" /> All offers
          </Button>
        }
      />

      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="grid min-w-0 gap-6">
          {formError && <FormAlert ref={alertRef} message={formError} />}

          {!existing && <OfferIdeas onUse={applyIdea} />}

          <Card className="gap-4 p-5">
            <h2 className="font-bold">1. What kind of offer?</h2>
            <TypePicker types={types} value={form.offer_type} onChange={pickType} />
          </Card>

          {type && (
            <Card className="gap-4 p-5">
              <h2 className="flex items-center gap-2 font-bold">
                2. {type.name}
                <span className="text-sm font-normal text-muted-foreground">· {type.example}</span>
              </h2>
              {type.fields.length > 0 ? (
                <div className="grid gap-5 sm:grid-cols-2">
                  {type.fields
                    .filter((f) => isVisible(f, form.values))
                    .map((f) => (
                      <DetailField
                        key={f.name}
                        field={f}
                        value={form.values[f.name] ?? ""}
                        error={errors[f.name]}
                        onChange={(v) => setValue(f.name, v)}
                      />
                    ))}
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field
                    label="Badge text"
                    optional
                    maxLength={24}
                    placeholder="e.g. Bring 5, go free"
                    value={form.badge_text}
                    onChange={(e) => set("badge_text", e.target.value)}
                    error={errors.badge_text}
                    hint={`Short text on the offer badge (${form.badge_text.length}/24). Leave empty for "SPECIAL OFFER".`}
                  />
                  <p className="self-center text-sm text-muted-foreground">
                    Write your offer in your own words below: title, description and conditions.
                  </p>
                </div>
              )}
            </Card>
          )}

          {type && (
            <Card className="gap-5 p-5">
              <h2 className="font-bold">3. About the offer</h2>
              <Field
                label="Title"
                optional={type.key !== "custom"}
                maxLength={120}
                placeholder={preview?.title ?? "e.g. Any 3 T-shirts for ₹999"}
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                error={errors.title}
                hint={type.key !== "custom" ? "Leave empty to use the suggested title." : undefined}
              />
              <div className="grid gap-2">
                <Label htmlFor="o-description" className="text-sm font-semibold">
                  Description <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="o-description"
                  rows={2}
                  maxLength={1000}
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  className="rounded-xl bg-card text-base sm:text-sm"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="o-terms" className="text-sm font-semibold">
                  Conditions <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="o-terms"
                  rows={2}
                  maxLength={1000}
                  placeholder="e.g. Weekdays only. Not valid with other offers."
                  value={form.terms}
                  onChange={(e) => set("terms", e.target.value)}
                  className="rounded-xl bg-card text-base sm:text-sm"
                />
              </div>
              <Field
                label="Offer image link"
                optional
                type="url"
                inputMode="url"
                maxLength={500}
                placeholder="https://…/photo.jpg"
                value={form.image_url}
                onChange={(e) => set("image_url", e.target.value)}
                error={errors.image_url}
                hint="A photo link shown on your shop page. Leave empty to show the offer icon."
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Starts on"
                  type="date"
                  value={form.start_date}
                  onChange={(e) => set("start_date", e.target.value)}
                  error={errors.start_date}
                  required
                />
                <Field
                  label="Ends on"
                  type="date"
                  min={form.start_date || undefined}
                  value={form.end_date}
                  onChange={(e) => set("end_date", e.target.value)}
                  error={errors.end_date}
                  hint="The offer disappears for customers after this day."
                  required
                />
              </div>
            </Card>
          )}
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-24" aria-label="Preview">
          <Card className="gap-3 bg-muted/40 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Eye className="size-4 text-brand" aria-hidden="true" /> What customers will see
            </p>
            {previewOffer ? (
              <div aria-live="polite">
                <OfferCard offer={previewOffer} showShop={false} />
              </div>
            ) : (
              <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                {type ? "Fill in the details to see the preview." : "Pick an offer type to start."}
              </p>
            )}
          </Card>
          <Button type="submit" size="lg" className="w-full" disabled={saving || !type}>
            {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
            {saving ? "Saving…" : existing ? "Save changes" : "Publish offer"}
          </Button>
        </aside>
      </form>
    </>
  );
}

export function OfferForm({ offerId }: { offerId?: number }) {
  const typesQuery = useApi<OfferType[]>("/offer-types");
  const offerQuery = useApi<Offer>(offerId ? `/shopkeeper/offers/${offerId}` : null);

  const error = typesQuery.error ?? offerQuery.error;
  if (error) {
    return <ErrorState message={error.status === 404 ? "This offer doesn't exist or isn't yours." : error.message} />;
  }
  if (!typesQuery.data || (offerId && !offerQuery.data)) {
    return (
      <div className="grid gap-6">
        <Skeleton className="h-16 w-80" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }
  return (
    <OfferFormInner
      key={offerQuery.data?.id ?? "new"}
      types={typesQuery.data}
      existing={offerId ? offerQuery.data : null}
    />
  );
}
