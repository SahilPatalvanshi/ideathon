import { useLocalSearchParams } from "expo-router";
import { Plus, Save, Sparkles, Trash2, X } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { AppHeader } from "@/components/app-header";
import { confirmAction, goBack, SwitchRow } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { VideoUpload } from "@/components/video-upload";
import { useToast } from "@/components/toast";
import { Button, Card, Chip, ErrorState, Field, FormAlert, IconButton, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { del, patch, post } from "@/lib/api";
import { asApiError, toNumber } from "@/lib/forms";
import { useTheme } from "@/lib/theme";
import type { CatalogItem, CatalogItemInput, DetailRow, GeneratedTags, PriceType, TagLang, TagSet } from "@/lib/types";

const PRICE_TYPES: { value: PriceType; label: string }[] = [
  { value: "fixed", label: "Fixed price" },
  { value: "from", label: "Starting from" },
  { value: "on_request", label: "On request" },
];

const TAG_LANGS: { value: TagLang; label: string; hint: string }[] = [
  { value: "en", label: "English", hint: "shoes, sneakers" },
  { value: "hinglish", label: "Hinglish", hint: "joota, joote" },
  { value: "hi", label: "Hindi", hint: "जूता" },
  { value: "gujlish", label: "Gujlish", hint: "champal" },
  { value: "gu", label: "Gujarati", hint: "ચંપલ" },
];

type TagText = Record<TagLang, string>;

interface FormState {
  name: string;
  price_type: PriceType;
  price: string;
  description: string;
  image_url: string;
  video_urls: string[];
  details: DetailRow[];
  is_visible: boolean;
  tags: TagText;
}

const NO_TAGS: TagText = { en: "", hi: "", gu: "", hinglish: "", gujlish: "" };

function tagsToText(t: TagSet): TagText {
  return { en: t.en.join(", "), hi: t.hi.join(", "), gu: t.gu.join(", "), hinglish: t.hinglish.join(", "), gujlish: t.gujlish.join(", ") };
}

function textToTags(t: TagText): TagSet {
  const split = (s: string) => [...new Set(s.split(/[,،\n]/).map((x) => x.trim()).filter(Boolean))];
  return { en: split(t.en), hi: split(t.hi), gu: split(t.gu), hinglish: split(t.hinglish), gujlish: split(t.gujlish) };
}

function fromItem(i: CatalogItem | null): FormState {
  if (!i) return { name: "", price_type: "fixed", price: "", description: "", image_url: "", video_urls: [], details: [], is_visible: true, tags: NO_TAGS };
  return {
    name: i.name,
    price_type: i.price_type,
    price: i.price === null ? "" : String(i.price),
    description: i.description ?? "",
    image_url: i.image_url ?? "",
    video_urls: i.video_urls ?? [],
    details: i.details,
    is_visible: i.is_visible,
    tags: tagsToText(i.tags),
  };
}

export default function ItemEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === "new";
  const item = useApi<CatalogItem>(isNew ? null : `/merchant/catalog/${id}`);
  return (
    <View style={{ flex: 1 }}>
      <AppHeader back={() => goBack("/merchant/catalog")} />
      {item.error ? (
        <Screen>
          <ErrorState message={item.error.message} onRetry={item.reload} />
        </Screen>
      ) : !isNew && !item.data ? (
        <Screen>
          <Skeleton height={420} />
        </Screen>
      ) : (
        <ItemForm key={item.data?.id ?? "new"} item={item.data ?? null} />
      )}
    </View>
  );
}

function ItemForm({ item }: { item: CatalogItem | null }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [form, setForm] = useState<FormState>(() => fromItem(item));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [busy, setBusy] = useState<"save" | "delete" | "tags" | null>(null);
  const set = <K extends keyof FormState>(key: K) => (v: FormState[K]) => setForm((f) => ({ ...f, [key]: v }));

  function setRow(index: number, part: keyof DetailRow, value: string) {
    setForm((f) => ({ ...f, details: f.details.map((r, i) => (i === index ? { ...r, [part]: value } : r)) }));
  }

  async function generateTags() {
    if (form.name.trim().length < 2) {
      setErrors({ name: "Enter the name first" });
      return;
    }
    setBusy("tags");
    try {
      const res = await post<GeneratedTags>("/merchant/catalog/generate-tags", { name: form.name.trim(), description: form.description.trim() || null });
      set("tags")(tagsToText(res.tags));
      toast.success("Tags ready. Check them before saving.");
    } catch (err) {
      toast.error(asApiError(err).message);
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = "Give the item a name";
    const price = toNumber(form.price);
    if (form.price_type !== "on_request" && price === null) e.price = "Enter a price, or choose On request";
    setErrors(e);
    setFormError(Object.keys(e).length ? "Please fix the highlighted fields." : null);
    if (Object.keys(e).length) return;

    const imageUrl = form.image_url.trim() || null;
    const body: CatalogItemInput = {
      name: form.name.trim(),
      price_type: form.price_type,
      price: form.price_type === "on_request" ? null : price,
      description: form.description.trim() || null,
      // Only when changed: this single link would replace all the photos added on the website.
      ...(imageUrl !== (item?.image_url ?? null) ? { image_url: imageUrl } : {}),
      video_urls: form.video_urls,
      details: form.details.filter((r) => r.title.trim() || r.details.trim()).map((r) => ({ title: r.title.trim(), details: r.details.trim() })),
      is_visible: form.is_visible,
      tags: textToTags(form.tags),
    };
    setBusy("save");
    try {
      if (item) await patch(`/merchant/catalog/${item.id}`, body);
      else await post("/merchant/catalog", body);
      toast.success(item ? "Item saved" : "Item added to your catalog");
      goBack("/merchant/catalog");
    } catch (err) {
      const apiError = asApiError(err);
      setErrors(apiError.fieldErrors);
      setFormError(apiError.message);
      setBusy(null);
    }
  }

  async function remove() {
    if (!item) return;
    if (!(await confirmAction("Delete this item?", `"${item.name}" will be removed from your catalog.`))) return;
    setBusy("delete");
    try {
      await del(`/merchant/catalog/${item.id}`);
      toast.success("Item deleted");
      goBack("/merchant/catalog");
    } catch (err) {
      toast.error(asApiError(err).message);
      setBusy(null);
    }
  }

  return (
    <Screen>
      <PageHeader eyebrow="Catalog" title={item ? "Edit item" : "Add an item"} />
      <View style={{ gap: 18 }}>
        {formError ? <FormAlert message={formError} /> : null}
        <Field label="Name" value={form.name} onChangeText={set("name")} placeholder="e.g. Running shoes, Haircut" error={errors.name} />
        <View style={{ gap: 8 }}>
          <Txt size={14} weight="600">Price</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {PRICE_TYPES.map((p) => (
              <Chip key={p.value} label={p.label} on={form.price_type === p.value} onPress={() => set("price_type")(p.value)} />
            ))}
          </View>
        </View>
        {form.price_type !== "on_request" ? (
          <Field label="Price (₹)" value={form.price} onChangeText={set("price")} keyboardType="decimal-pad" placeholder="e.g. 999" error={errors.price} />
        ) : null}
        <Field label="Description" optional multiline value={form.description} onChangeText={set("description")} error={errors.description} style={{ minHeight: 80, textAlignVertical: "top" }} />
        <Field label="Photo link" optional value={form.image_url} onChangeText={set("image_url")} autoCapitalize="none" keyboardType="url" placeholder="https://…" error={errors.image_url} />
        <VideoUpload
          value={form.video_urls}
          onChange={(update) => setForm((f) => ({ ...f, video_urls: update(f.video_urls) }))}
          onBusyChange={setVideoBusy}
          error={errors.video_urls}
        />

        <Card style={{ gap: 12 }}>
          <Txt weight="700">Details</Txt>
          <Txt size={13} muted>Rows like Size → 7, 8, 9 or Duration → 45 minutes.</Txt>
          {form.details.map((row, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
              <View style={{ flex: 2 }}>
                <Field label="Title" value={row.title} onChangeText={(v) => setRow(i, "title", v)} placeholder="Size" />
              </View>
              <View style={{ flex: 3 }}>
                <Field label="Details" value={row.details} onChangeText={(v) => setRow(i, "details", v)} placeholder="7, 8, 9" />
              </View>
              <IconButton icon={X} label="Remove row" onPress={() => set("details")(form.details.filter((_, j) => j !== i))} color={colors.mutedForeground} />
            </View>
          ))}
          <Button title="Add a row" icon={Plus} variant="outline" size="sm" style={{ alignSelf: "flex-start" }} onPress={() => set("details")([...form.details, { title: "", details: "" }])} />
        </Card>

        <Card style={{ gap: 12 }}>
          <Txt weight="700">Search tags</Txt>
          <Txt size={13} muted>Words customers might type, in any language. Separate them with commas.</Txt>
          <Button title={busy === "tags" ? "Making tags…" : "Generate tags"} icon={Sparkles} variant="secondary" loading={busy === "tags"} disabled={busy !== null} onPress={generateTags} />
          {TAG_LANGS.map((l) => (
            <Field key={l.value} label={l.label} value={form.tags[l.value]} onChangeText={(v) => set("tags")({ ...form.tags, [l.value]: v })} placeholder={l.hint} autoCapitalize="none" />
          ))}
        </Card>

        <SwitchRow label="Show to customers" hint="Turn off to hide it without deleting it." value={form.is_visible} onChange={set("is_visible")} />

        <Button title={busy === "save" ? "Saving…" : item ? "Save changes" : "Add to catalog"} icon={Save} size="lg" loading={busy === "save"} disabled={busy !== null || videoBusy} onPress={save} />
        {item ? <Button title="Delete item" icon={Trash2} variant="outline" loading={busy === "delete"} disabled={busy !== null} onPress={remove} /> : null}
      </View>
    </Screen>
  );
}
