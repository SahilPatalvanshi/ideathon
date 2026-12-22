"use client";

import { AlertTriangle, Check, Loader2, LocateFixed, MapPin, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, FormAlert } from "@/components/auth/form-bits";
import { CategoryIcon } from "@/components/dashboard-bits";
import { SearchResults } from "@/components/nearby/area-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ImageUpload } from "@/components/shopkeeper/image-upload";
import { useApi } from "@/hooks/use-api";
import { api, ApiError, patch, post } from "@/lib/api";
import type { LatLng } from "@/lib/geo";
import { inAhmedabad } from "@/lib/map-style";
import type { Category, MyShop, Place, ShopInput } from "@/lib/types";
import { cn } from "@/lib/utils";

const LocationMap = dynamic(() => import("@/components/shopkeeper/location-map"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

const OUTSIDE = "AasPass is open only in Ahmedabad for now. Put the pin on your shop in Ahmedabad.";

/** The five categories as big radio cards, each saying what it sells and giving examples (spec 005 US5). */
export function CategoryPicker({
  categories,
  value,
  onChange,
  error,
}: {
  categories: Category[];
  value: number | null;
  onChange: (id: number) => void;
  error?: string;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-semibold">What kind of shop is it?</legend>
      <div role="radiogroup" className="grid gap-2 sm:grid-cols-2" aria-invalid={error ? true : undefined}>
        {categories.map((c) => {
          const checked = value === c.id;
          return (
            <label
              key={c.id}
              className={cn(
                "flex cursor-pointer gap-3 rounded-2xl border bg-card p-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                checked ? "border-primary bg-secondary/60 ring-1 ring-primary" : "hover:border-primary/40",
              )}
            >
              <input
                type="radio"
                name="category"
                value={c.id}
                checked={checked}
                onChange={() => onChange(c.id)}
                className="sr-only"
              />
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", `cat-tile-${c.slug}`)}>
                <CategoryIcon name={c.icon} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-semibold">
                  {c.name}
                  {checked && <Check className="size-4 text-primary" aria-hidden="true" />}
                </span>
                <Badge variant="outline" className="mt-1">{c.kind === "service" ? "Services" : "Products"}</Badge>
                {c.examples && c.examples.length > 0 && (
                  <span className="mt-1.5 block text-xs leading-relaxed text-muted-foreground">{c.examples.join(" · ")}</span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </fieldset>
  );
}

function blank(v: string): string | null {
  const t = v.trim();
  return t ? t : null;
}

export function ShopForm({
  shop,
  onSaved,
  onCancel,
}: {
  shop: MyShop | null;
  onSaved: (shop: MyShop) => void;
  /** Shown as a Cancel button next to Save (My shop edit mode). */
  onCancel?: () => void;
}) {
  const categories = useApi<Category[]>("/categories");
  const [name, setName] = useState(shop?.name ?? "");
  const [categoryId, setCategoryId] = useState<number | null>(shop?.category?.id ?? null);
  const [area, setArea] = useState(shop?.area ?? "");
  const [address, setAddress] = useState(shop?.address ?? "");
  const [point, setPoint] = useState<LatLng | null>(
    shop?.latitude != null && shop?.longitude != null ? { latitude: shop.latitude, longitude: shop.longitude } : null,
  );
  const [hours, setHours] = useState(shop?.opening_hours ?? "");
  const [phone, setPhone] = useState(shop?.phone ?? "");
  const [description, setDescription] = useState(shop?.description ?? "");
  const instagram = shop?.instagram_handle ?? "";
  const [logoUrl, setLogoUrl] = useState(shop?.logo_url ?? "");
  const [coverUrl, setCoverUrl] = useState(shop?.cover_url ?? "");
  const [query, setQuery] = useState("");
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const chosen = categories.data?.find((c) => c.id === categoryId) ?? null;
  const kindChanged = shop?.category && chosen && shop.category.kind !== chosen.kind && shop.item_count > 0;
  const outside = point !== null && !inAhmedabad(point.latitude, point.longitude);

  async function suggestArea(p: LatLng) {
    if (area.trim()) return;
    try {
      const place = await api<Place>(
        `/shopkeeper/places/reverse?latitude=${p.latitude.toFixed(4)}&longitude=${p.longitude.toFixed(4)}`,
      );
      if (place.area) setArea((current) => current || place.area || "");
    } catch {
      // Area stays empty; the shopkeeper types it.
    }
  }

  function movePin(p: LatLng) {
    setPoint(p);
    setErrors((e) => ({ ...e, latitude: "" }));
    void suggestArea(p);
  }

  function pickPlace(place: Place) {
    setQuery("");
    if (place.area && !area.trim()) setArea(place.area);
    setPoint({ latitude: place.latitude, longitude: place.longitude });
  }

  function locateMe() {
    if (!window.isSecureContext || !("geolocation" in navigator)) {
      toast.error("Location works only on this computer or an https page. Search your area or tap the map instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        movePin({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location. Search your area or tap the map instead.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (name.trim().length < 2) found.name = "Enter your shop's name";
    if (!categoryId) found.category_id = "Pick what kind of shop it is";
    if (area.trim().length < 2) found.area = "Enter the area, like Satellite or Maninagar";
    if (address.trim().length < 5) found.address = "Enter the full address";
    if (!point) found.latitude = "Put the pin on your shop on the map";
    else if (outside) found.latitude = OUTSIDE;
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError("Please fix the highlighted fields.");
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }

    const body: ShopInput = {
      name: name.trim(),
      category_id: categoryId!,
      area: area.trim(),
      address: address.trim(),
      latitude: Number(point!.latitude.toFixed(6)),
      longitude: Number(point!.longitude.toFixed(6)),
      opening_hours: blank(hours),
      phone: blank(phone),
      description: blank(description),
      instagram_handle: blank(instagram),
      logo_url: blank(logoUrl),
      cover_url: blank(coverUrl),
    };
    setSaving(true);
    setFormError(null);
    try {
      const saved = shop ? await patch<MyShop>("/shopkeeper/shop", body) : await post<MyShop>("/shopkeeper/shop", body);
      toast.success(shop ? "Shop details saved" : "Your shop is live on AasPass");
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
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
    <form onSubmit={submit} noValidate className="grid gap-8">
      {formError && <FormAlert ref={alertRef} message={formError} />}

      <section className="grid gap-5 rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">About the shop</h2>
        <Field label="Shop name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} maxLength={120} autoComplete="organization" required />
        {categories.data ? (
          <CategoryPicker categories={categories.data} value={categoryId} onChange={setCategoryId} error={errors.category_id} />
        ) : (
          <Skeleton className="h-48 rounded-2xl" />
        )}
        {kindChanged && (
          <p className="flex items-start gap-2 rounded-xl bg-warning-soft p-3 text-sm text-foreground">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            Your {shop!.item_count} listed {shop!.category!.kind === "service" ? "services" : "products"} stay as they are and
            will be shown as {chosen!.kind === "service" ? "services" : "products"}.
          </p>
        )}
        <div className="grid gap-2">
          <Label htmlFor="shop-description" className="text-sm font-semibold">
            Short description <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="shop-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="What you sell and what makes your shop special"
            className="rounded-xl bg-card"
          />
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl border bg-card p-4 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold">Shop photos</h2>
          <p className="mt-1 text-sm text-muted-foreground">Customers see these on your shop page, the map and in search.</p>
        </div>
        <ImageUpload
          label="Shop profile photo"
          hint="Your logo or a clear photo of your shop front. Shown as a square."
          kind="shop_logo"
          shape="square"
          value={logoUrl}
          onChange={setLogoUrl}
          error={errors.logo_url}
        />
        <ImageUpload
          label="Cover photo"
          hint="A wide photo of your shop or products, shown at the top of your shop page."
          kind="shop_cover"
          value={coverUrl}
          onChange={setCoverUrl}
          error={errors.cover_url}
        />
      </section>

      <section className="grid gap-5 rounded-2xl border bg-card p-4 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold">Where is it?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Ahmedabad only for now. Search your area, then tap or drag the pin onto your shop.</p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="place-search" className="text-sm font-semibold">Find your area</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="place-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Area or landmark, like Bopal or Law Garden"
                className="h-11 rounded-xl bg-card pl-9"
                autoComplete="off"
              />
            </div>
            <Button type="button" variant="outline" className="h-11" onClick={locateMe} disabled={locating}>
              {locating ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <LocateFixed aria-hidden="true" />}
              <span className="hidden sm:inline">Use my location</span>
              <span className="sr-only sm:hidden">Use my location</span>
            </Button>
          </div>
          {query.trim() && (
            <div className="rounded-xl border bg-card p-2">
              <SearchResults query={query} onPick={pickPlace} base="/shopkeeper/places" />
            </div>
          )}
        </div>
        <div className="relative isolate h-72 overflow-hidden rounded-2xl border sm:h-80">
          <LocationMap point={point} onMove={movePin} />
        </div>
        <p className={cn("flex items-center gap-2 text-sm", errors.latitude || outside ? "font-medium text-destructive" : "text-muted-foreground")} aria-live="polite">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          {errors.latitude || (outside ? OUTSIDE : point ? `Pin placed at ${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}` : "No pin yet")}
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Area" value={area} onChange={(e) => setArea(e.target.value)} error={errors.area} maxLength={120} hint="Shown to customers, like Satellite" />
          <Field label="Full address" value={address} onChange={(e) => setAddress(e.target.value)} error={errors.address} maxLength={255} autoComplete="street-address" />
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Contact and timings</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Opening hours" optional value={hours} onChange={(e) => setHours(e.target.value)} error={errors.opening_hours} maxLength={120} placeholder="10:00 AM - 9:00 PM, closed Tuesday" />
          <Field label="Phone" optional type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} maxLength={20} autoComplete="tel" placeholder="98765 43210" />
        </div>
      </section>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="lg" disabled={saving} className="min-w-40">
          {saving && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {shop ? "Save changes" : "Create my shop"}
        </Button>
      </div>
    </form>
  );
}
