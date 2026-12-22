import * as Location from "expo-location";
import { router } from "expo-router";
import { LocateFixed, MapPin, Save, Search } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { AppHeader } from "@/components/app-header";
import { CategoryIcon } from "@/components/brand";
import { ImageUpload } from "@/components/image-upload";
import { goBack } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { Button, Card, ErrorState, Field, FieldError, FormAlert, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useApi, useDebounced } from "@/hooks/use-api";
import { api, ApiError, patch, post } from "@/lib/api";
import { roundCoord } from "@/lib/format";
import { asApiError } from "@/lib/forms";
import { useTheme } from "@/lib/theme";
import type { Category, MyShop, Place } from "@/lib/types";

interface Form {
  name: string;
  category_id: number | null;
  area: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  opening_hours: string;
  phone: string;
  description: string;
  instagram_handle: string;
  logo_url: string;
  cover_url: string;
}

const EMPTY: Form = {
  name: "",
  category_id: null,
  area: "",
  address: "",
  latitude: null,
  longitude: null,
  opening_hours: "",
  phone: "",
  description: "",
  instagram_handle: "",
  logo_url: "",
  cover_url: "",
};

function fromShop(s: MyShop): Form {
  return {
    name: s.name,
    category_id: s.category?.id ?? null,
    area: s.area ?? "",
    address: s.address,
    latitude: s.latitude,
    longitude: s.longitude,
    opening_hours: s.opening_hours ?? "",
    phone: s.phone ?? "",
    description: s.description ?? "",
    instagram_handle: s.instagram_handle ?? "",
    logo_url: s.logo_url ?? "",
    cover_url: s.cover_url ?? "",
  };
}

/** Set up the shop the first time, or edit it later (same form). */
export default function ShopSetupScreen() {
  // undefined = loading, null = no shop yet.
  const [shop, setShop] = useState<MyShop | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<MyShop>("/shopkeeper/shop")
      .then((s) => !cancelled && setShop(s))
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) setShop(null);
        else setLoadError(asApiError(err).message);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return (
    <View style={{ flex: 1 }}>
      <AppHeader back={() => goBack("/shopkeeper")} />
      {loadError ? (
        <Screen>
          <ErrorState
            message={loadError}
            onRetry={() => {
              setLoadError(null);
              setAttempt((a) => a + 1);
            }}
          />
        </Screen>
      ) : shop === undefined ? (
        <Screen>
          <Skeleton height={400} />
        </Screen>
      ) : (
        <ShopForm shop={shop} />
      )}
    </View>
  );
}

function ShopForm({ shop }: { shop: MyShop | null }) {
  const { colors } = useTheme();
  const toast = useToast();
  const categories = useApi<Category[]>("/categories");
  const [form, setForm] = useState<Form>(() => (shop ? fromShop(shop) : EMPTY));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [query, setQuery] = useState("");
  const set = <K extends keyof Form>(key: K) => (value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function useMyLocation() {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        toast.error("Location access is off. Search for your area instead.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const latitude = roundCoord(pos.coords.latitude);
      const longitude = roundCoord(pos.coords.longitude);
      setForm((f) => ({ ...f, latitude, longitude }));
      const place = await api<Place>(`/shopkeeper/places/reverse?latitude=${latitude}&longitude=${longitude}`).catch(() => null);
      if (place) setForm((f) => ({ ...f, area: f.area || place.area || "", address: f.address || place.label }));
      toast.success("Pin placed at your current location");
    } catch {
      toast.error("Couldn't find your location. Search for your area instead.");
    } finally {
      setLocating(false);
    }
  }

  function pickPlace(place: Place) {
    setForm((f) => ({
      ...f,
      latitude: place.latitude,
      longitude: place.longitude,
      area: place.area ?? f.area,
      address: f.address || place.label,
    }));
    setQuery("");
  }

  async function save() {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = "Enter your shop's name";
    if (!form.category_id) e.category_id = "Pick a category";
    if (form.area.trim().length < 2) e.area = "Enter the area, like Satellite";
    if (form.address.trim().length < 5) e.address = "Enter the full address";
    if (form.latitude === null || form.longitude === null) e.latitude = "Place the pin: use your location or search the area";
    setErrors(e);
    setFormError(Object.keys(e).length ? "Please fix the highlighted fields." : null);
    if (Object.keys(e).length) return;

    const body = {
      name: form.name.trim(),
      category_id: form.category_id,
      area: form.area.trim(),
      address: form.address.trim(),
      latitude: form.latitude,
      longitude: form.longitude,
      opening_hours: form.opening_hours.trim() || null,
      phone: form.phone.trim() || null,
      description: form.description.trim() || null,
      instagram_handle: form.instagram_handle.trim() || null,
      logo_url: form.logo_url || null,
      cover_url: form.cover_url || null,
    };
    setSaving(true);
    try {
      if (shop) await patch<MyShop>("/shopkeeper/shop", body);
      else await post<MyShop>("/shopkeeper/shop", body);
      toast.success(shop ? "Shop details saved" : "Your shop is live on AasPass!");
      router.replace("/shopkeeper");
    } catch (err) {
      const apiError = asApiError(err);
      setErrors(apiError.fieldErrors);
      setFormError(apiError.message);
      setSaving(false);
    }
  }

  return (
    <Screen>
      <PageHeader
        eyebrow={shop ? "My shop" : "Step 1 of 1"}
        title={shop ? "Edit shop details" : "Set up your shop"}
        description="Customers see this on the map and on your shop page. AasPass is open in Ahmedabad for now."
      />
      <View style={{ gap: 18 }}>
        {formError ? <FormAlert message={formError} /> : null}
        <Field label="Shop name" value={form.name} onChangeText={set("name")} placeholder="e.g. Shree Footwear" error={errors.name} />

        <View style={{ gap: 8 }}>
          <Txt size={14} weight="600">Category</Txt>
          {categories.data ? (
            <View style={{ gap: 8 }}>
              {categories.data.map((c) => {
                const on = form.category_id === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => set("category_id")(c.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      padding: 12,
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: on ? colors.primary : colors.input,
                      backgroundColor: on ? colors.hotSoft : colors.card,
                    }}
                  >
                    <CategoryIcon name={c.icon} size={20} color={on ? colors.primary : colors.mutedForeground} />
                    <View style={{ flex: 1 }}>
                      <Txt size={14} weight="700">{c.name}</Txt>
                      {c.tagline ? <Txt size={12} muted>{c.tagline}</Txt> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : categories.error ? (
            <FieldError message={categories.error.message} />
          ) : (
            <Skeleton height={120} />
          )}
          {errors.category_id ? <FieldError message={errors.category_id} /> : null}
        </View>

        <Card style={{ gap: 12 }}>
          <Txt weight="700">Shop location</Txt>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <MapPin size={16} color={form.latitude !== null ? colors.map : colors.mutedForeground} />
            <Txt size={13} muted style={{ flex: 1 }}>
              {form.latitude !== null && form.longitude !== null
                ? `Pin at ${form.latitude.toFixed(4)}, ${form.longitude.toFixed(4)}`
                : "No pin yet"}
            </Txt>
          </View>
          <Button title={locating ? "Finding you…" : "Use my current location"} icon={LocateFixed} variant="map" loading={locating} onPress={useMyLocation} />
          <Field
            label="Or search your area"
            value={query}
            onChangeText={setQuery}
            placeholder="e.g. Satellite, CG Road"
            right={<Search size={16} color={colors.mutedForeground} />}
          />
          <PlaceResults query={query} onPick={pickPlace} />
          {errors.latitude ? <FieldError message={errors.latitude} /> : null}
        </Card>

        <Field label="Area" value={form.area} onChangeText={set("area")} placeholder="e.g. Satellite" error={errors.area} />
        <Field label="Address" value={form.address} onChangeText={set("address")} multiline placeholder="Shop no., building, road" error={errors.address} style={{ minHeight: 72, textAlignVertical: "top" }} />
        <Field label="Opening hours" optional value={form.opening_hours} onChangeText={set("opening_hours")} placeholder="e.g. 10 am – 9 pm, closed Tuesday" error={errors.opening_hours} />
        <Field label="Phone" optional value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" placeholder="98765 43210" error={errors.phone} />
        <Field label="About the shop" optional value={form.description} onChangeText={set("description")} multiline placeholder="What makes your shop special" error={errors.description} style={{ minHeight: 90, textAlignVertical: "top" }} />
        <ImageUpload
          label="Shop profile photo"
          hint="Your logo or a clear photo of your shop front."
          kind="shop_logo"
          shape="square"
          value={form.logo_url}
          onChange={set("logo_url")}
          error={errors.logo_url}
        />
        <ImageUpload
          label="Cover photo"
          hint="A wide photo shown at the top of your shop page."
          kind="shop_cover"
          value={form.cover_url}
          onChange={set("cover_url")}
          error={errors.cover_url}
        />
        <Button title={saving ? "Saving…" : shop ? "Save changes" : "Create my shop"} icon={Save} size="lg" loading={saving} onPress={save} />
      </View>
    </Screen>
  );
}

function PlaceResults({ query, onPick }: { query: string; onPick: (p: Place) => void }) {
  const { colors } = useTheme();
  const q = useDebounced(query.trim(), 400);
  const { data, error, loading } = useApi<Place[]>(q.length >= 2 ? `/shopkeeper/places/search?q=${encodeURIComponent(q)}` : null);
  if (query.trim().length < 2) return null;
  if (error) return <FieldError message={error.message} />;
  if (loading || !data || q !== query.trim()) return <ActivityIndicator color={colors.mutedForeground} />;
  if (!data.length) return <Txt size={13} muted>No places found. Try a nearby landmark.</Txt>;
  return (
    <View>
      {data.slice(0, 6).map((p) => (
        <Pressable
          key={`${p.latitude},${p.longitude},${p.label}`}
          onPress={() => onPick(p)}
          style={({ pressed }) => ({ flexDirection: "row", gap: 10, alignItems: "center", padding: 10, borderRadius: 10, backgroundColor: pressed ? colors.accent : "transparent" })}
        >
          <MapPin size={16} color={colors.brand} />
          <Txt size={14} numberOfLines={2} style={{ flex: 1 }}>{p.label}</Txt>
        </Pressable>
      ))}
    </View>
  );
}
