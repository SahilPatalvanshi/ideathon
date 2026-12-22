import { useLocalSearchParams } from "expo-router";
import { ArrowLeft, Eye, Save, Trash2, Users } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { AppHeader } from "@/components/app-header";
import { OfferTypeIcon } from "@/components/brand";
import { ImageUpload } from "@/components/image-upload";
import { confirmAction, goBack, ListRow, OfferStatusBadge, SwitchRow } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Chip, ErrorState, Field, FieldError, FormAlert, PageHeader, SectionTitle, Skeleton, Txt } from "@/components/ui";
import { useApi, useDebounced } from "@/hooks/use-api";
import { del, patch, post } from "@/lib/api";
import { formatCount, timeAgo } from "@/lib/format";
import { addDays, asApiError, isIsoDay, toNumber } from "@/lib/forms";
import { useTheme } from "@/lib/theme";
import type { Offer, OfferField, OfferPreview, OfferType, OfferTypeKey, ShopViewer, ViewerPage } from "@/lib/types";

type Values = Record<string, string | boolean>;

interface FormState {
  offer_type: OfferTypeKey | null;
  details: Values;
  title: string;
  description: string;
  terms: string;
  badge_text: string;
  image_url: string;
  start_date: string;
  end_date: string;
}

function blankForm(type: OfferTypeKey | null = null): FormState {
  return { offer_type: type, details: {}, title: "", description: "", terms: "", badge_text: "", image_url: "", start_date: addDays(0), end_date: addDays(14) };
}

function fromOffer(o: Offer): FormState {
  const details: Values = {};
  for (const [k, v] of Object.entries(o.details)) details[k] = typeof v === "boolean" ? v : String(v);
  return {
    offer_type: o.offer_type,
    details,
    title: o.title,
    description: o.description ?? "",
    terms: o.terms ?? "",
    badge_text: o.badge_text ?? "",
    image_url: o.image_url ?? "",
    start_date: o.start_date.slice(0, 10),
    end_date: o.end_date.slice(0, 10),
  };
}

function visible(field: OfferField, values: Values): boolean {
  if (!field.show_when) return true;
  return String(values[field.show_when.field] ?? "") === field.show_when.equals;
}

/** The form's values as the API wants them: numbers as numbers, empty and hidden fields left out. */
function toBody(form: FormState, type: OfferType | undefined) {
  const details: Record<string, string | number | boolean> = {};
  for (const field of type?.fields ?? []) {
    if (!visible(field, form.details)) continue;
    const raw = form.details[field.name];
    if (field.kind === "bool") {
      if (raw !== undefined) details[field.name] = Boolean(raw);
      continue;
    }
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text) continue;
    if (field.kind === "int" || field.kind === "percent" || field.kind === "money") {
      const n = toNumber(text);
      details[field.name] = n === null ? text : n;
    } else details[field.name] = text;
  }
  return {
    offer_type: form.offer_type,
    details,
    title: form.title.trim() || null,
    description: form.description.trim() || null,
    terms: form.terms.trim() || null,
    badge_text: form.offer_type === "custom" ? form.badge_text.trim() || null : null,
    image_url: form.image_url || null,
    start_date: isIsoDay(form.start_date) ? form.start_date.trim() : null,
    end_date: isIsoDay(form.end_date) ? form.end_date.trim() : null,
  };
}

export default function OfferEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === "new";
  const types = useApi<OfferType[]>("/offer-types");
  const offer = useApi<Offer>(isNew ? null : `/shopkeeper/offers/${id}`);

  let body;
  if (types.error || offer.error) {
    body = (
      <Screen>
        <ErrorState
          message={(types.error ?? offer.error)!.message}
          onRetry={() => {
            types.reload();
            offer.reload();
          }}
        />
      </Screen>
    );
  } else if (!types.data || (!isNew && !offer.data)) {
    body = (
      <Screen>
        <Skeleton height={420} />
      </Screen>
    );
  } else {
    body = <OfferForm key={offer.data?.id ?? "new"} types={types.data} offer={offer.data ?? null} />;
  }

  return (
    <View style={{ flex: 1 }}>
      <AppHeader back={() => goBack("/shopkeeper/offers")} />
      {body}
    </View>
  );
}

function OfferForm({ types, offer }: { types: OfferType[]; offer: Offer | null }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [form, setForm] = useState<FormState>(() => (offer ? fromOffer(offer) : blankForm()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const type = types.find((t) => t.key === form.offer_type);

  const set = (key: keyof Omit<FormState, "details" | "offer_type">) => (v: string) => setForm((f) => ({ ...f, [key]: v }));
  const setDetail = (name: string, v: string | boolean) => setForm((f) => ({ ...f, details: { ...f.details, [name]: v } }));

  // Live preview of the badge and summary the server builds.
  const bodyJson = useMemo(() => JSON.stringify(toBody(form, type)), [form, type]);
  const debounced = useDebounced(bodyJson, 500);
  const [preview, setPreview] = useState<OfferPreview | null>(null);
  useEffect(() => {
    if (!form.offer_type) return;
    let cancelled = false;
    post<OfferPreview>("/shopkeeper/offers/preview", JSON.parse(debounced))
      .then((p) => !cancelled && setPreview(p))
      .catch(() => !cancelled && setPreview(null));
    return () => {
      cancelled = true;
    };
  }, [debounced, form.offer_type]);

  if (!form.offer_type) {
    return (
      <Screen>
        <PageHeader eyebrow="New offer" title="What kind of offer?" description="Pick a type. You fill in only the details it needs." />
        <View style={{ gap: 10 }}>
          {types.map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setForm(blankForm(t.key))}
              accessibilityRole="button"
              style={({ pressed }) => [
                { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
                { borderColor: colors.border, backgroundColor: pressed ? colors.accent : colors.card },
              ]}
            >
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.hotSoft, alignItems: "center", justifyContent: "center" }}>
                <OfferTypeIcon name={t.icon} size={20} color={colors.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="700">{t.name}</Txt>
                <Txt size={13} muted>{t.example}</Txt>
              </View>
            </Pressable>
          ))}
        </View>
      </Screen>
    );
  }

  async function save() {
    const e: Record<string, string> = {};
    if (!isIsoDay(form.start_date)) e.start_date = "Use the format YYYY-MM-DD";
    if (!isIsoDay(form.end_date)) e.end_date = "Use the format YYYY-MM-DD";
    for (const f of type?.fields ?? []) {
      if (f.required && f.kind !== "bool" && visible(f, form.details) && !String(form.details[f.name] ?? "").trim()) e[f.name] = "This is needed";
    }
    setErrors(e);
    setFormError(Object.keys(e).length ? "Please fix the highlighted fields." : null);
    if (Object.keys(e).length) return;

    setBusy("save");
    try {
      const payload = toBody(form, type);
      if (offer) await patch<Offer>(`/shopkeeper/offers/${offer.id}`, payload);
      else await post<Offer>("/shopkeeper/offers", payload);
      toast.success(offer ? "Offer saved" : "Offer posted");
      goBack("/shopkeeper/offers");
    } catch (err) {
      const apiError = asApiError(err);
      setErrors(apiError.fieldErrors);
      setFormError(apiError.message);
      setBusy(null);
    }
  }

  async function remove() {
    if (!offer) return;
    if (!(await confirmAction("Delete this offer?", "Customers won't see it any more. Reels that show it keep playing without it."))) return;
    setBusy("delete");
    try {
      await del(`/shopkeeper/offers/${offer.id}`);
      toast.success("Offer deleted");
      goBack("/shopkeeper/offers");
    } catch (err) {
      toast.error(asApiError(err).message);
      setBusy(null);
    }
  }

  return (
    <Screen>
      <PageHeader eyebrow={offer ? "Edit offer" : "New offer"} title={type?.name ?? "Offer"} description={type?.example} />
      {!offer ? (
        <Button title="Change type" icon={ArrowLeft} variant="ghost" size="sm" style={{ alignSelf: "flex-start", marginTop: -10, marginBottom: 10 }} onPress={() => setForm((f) => ({ ...f, offer_type: null }))} />
      ) : null}

      <Card style={{ gap: 6, marginBottom: 18, backgroundColor: colors.hotSoft, borderColor: colors.hotSoft }}>
        <Txt size={12} weight="600" muted>Preview</Txt>
        <Badge label={preview?.headline ?? "…"} color={colors.primaryForeground} background={colors.primary} />
        <Txt heading size={17} weight="700">{form.title.trim() || preview?.title || "Your offer"}</Txt>
        {preview?.summary ? <Txt size={13} muted>{preview.summary}</Txt> : null}
        {offer ? <OfferStatusBadge status={offer.status} /> : null}
      </Card>

      <View style={{ gap: 18 }}>
        {formError ? <FormAlert message={formError} /> : null}

        {type?.fields.filter((f) => visible(f, form.details)).map((f) => (
          <DetailField key={f.name} field={f} value={form.details[f.name]} onChange={(v) => setDetail(f.name, v)} error={errors[f.name]} />
        ))}

        {form.offer_type === "custom" ? (
          <Field label="Badge text" value={form.badge_text} onChangeText={set("badge_text")} maxLength={24} placeholder="e.g. HAPPY HOURS" error={errors.badge_text} />
        ) : null}
        <Field label="Title" optional value={form.title} onChangeText={set("title")} placeholder={preview?.title ?? "We make one from the details"} error={errors.title} />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="Starts" value={form.start_date} onChangeText={set("start_date")} placeholder="YYYY-MM-DD" error={errors.start_date} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Ends" value={form.end_date} onChangeText={set("end_date")} placeholder="YYYY-MM-DD" error={errors.end_date} />
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: -8 }}>
          {[7, 14, 30].map((n) => (
            <Chip key={n} label={`${n} days`} on={form.end_date === addDays(n - 1, new Date(form.start_date))} onPress={() => setForm((f) => ({ ...f, end_date: addDays(n - 1, isIsoDay(f.start_date) ? new Date(f.start_date) : new Date()) }))} />
          ))}
        </View>
        <Field label="Description" optional multiline value={form.description} onChangeText={set("description")} error={errors.description} style={{ minHeight: 80, textAlignVertical: "top" }} />
        <Field label="Terms" optional multiline value={form.terms} onChangeText={set("terms")} placeholder="e.g. Not valid with other offers" error={errors.terms} style={{ minHeight: 70, textAlignVertical: "top" }} />
        <ImageUpload
          label="Offer image"
          hint="A photo of the product or offer. Without one, customers see the offer icon."
          kind="offer"
          value={form.image_url}
          onChange={set("image_url")}
          error={errors.image_url}
        />

        <Button title={busy === "save" ? "Saving…" : offer ? "Save changes" : "Post offer"} icon={Save} size="lg" loading={busy === "save"} disabled={busy !== null} onPress={save} />
        {offer ? <Button title="Delete offer" icon={Trash2} variant="outline" loading={busy === "delete"} disabled={busy !== null} onPress={remove} /> : null}
      </View>

      {offer ? <Viewers offerId={offer.id} /> : null}
    </Screen>
  );
}

function DetailField({ field, value, onChange, error }: { field: OfferField; value: string | boolean | undefined; onChange: (v: string | boolean) => void; error?: string }) {
  const optional = !field.required;
  const text = typeof value === "string" ? value : "";
  switch (field.kind) {
    case "bool":
      return <SwitchRow label={field.label} hint={field.help ?? undefined} value={Boolean(value)} onChange={onChange} />;
    case "choice":
      return (
        <View style={{ gap: 8 }}>
          <Txt size={14} weight="600">{field.label}{optional ? <Txt size={14} muted> (optional)</Txt> : null}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {field.options.map((o) => (
              <Chip key={o.value} label={o.label} on={text === o.value} onPress={() => onChange(text === o.value && optional ? "" : o.value)} />
            ))}
          </View>
          {error ? <FieldError message={error} /> : null}
        </View>
      );
    case "int":
    case "percent":
    case "money":
      return (
        <Field
          label={field.label}
          optional={optional}
          value={text}
          onChangeText={onChange}
          keyboardType={field.kind === "money" ? "decimal-pad" : "number-pad"}
          placeholder={field.placeholder ?? (field.min !== null && field.max !== null ? `${field.min} – ${field.max}` : undefined)}
          hint={field.help ?? undefined}
          error={error}
        />
      );
    case "date":
      return <Field label={field.label} optional={optional} value={text} onChangeText={onChange} placeholder="YYYY-MM-DD" hint={field.help ?? undefined} error={error} />;
    default:
      return (
        <Field
          label={field.label}
          optional={optional}
          value={text}
          onChangeText={onChange}
          multiline={field.kind === "textarea"}
          placeholder={field.placeholder ?? undefined}
          hint={field.help ?? undefined}
          error={error}
          style={field.kind === "textarea" ? { minHeight: 80, textAlignVertical: "top" } : undefined}
        />
      );
  }
}

function Viewers({ offerId }: { offerId: number }) {
  const { colors } = useTheme();
  const { data, error } = useApi<ViewerPage<ShopViewer>>(`/shopkeeper/offers/${offerId}/viewers`);
  return (
    <View style={{ marginTop: 28 }}>
      <SectionTitle title="Who viewed it" />
      {error ? (
        <Txt size={13} muted>{error.message}</Txt>
      ) : !data ? (
        <Skeleton height={80} />
      ) : (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 16 }}>
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <Eye size={16} color={colors.brand} />
              <Txt weight="700">{formatCount(data.views)} views</Txt>
            </View>
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <Users size={16} color={colors.brand} />
              <Txt weight="700">{formatCount(data.viewers)} people</Txt>
            </View>
          </View>
          {data.items.length ? (
            <Card padded={false} style={{ overflow: "hidden" }}>
              {data.items.slice(0, 20).map((v, i, arr) => (
                <ListRow
                  key={`${v.full_name}-${i}`}
                  title={v.full_name}
                  subtitle={`${v.area ?? "Area not shared"} · ${v.views} view${v.views === 1 ? "" : "s"} · ${timeAgo(v.last_viewed)}`}
                  last={i === arr.length - 1}
                />
              ))}
            </Card>
          ) : (
            <Txt size={13} muted>Nobody has opened this offer yet.</Txt>
          )}
        </View>
      )}
    </View>
  );
}
