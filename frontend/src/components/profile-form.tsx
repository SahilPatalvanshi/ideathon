"use client";

import { Camera, CalendarDays, Check, Loader2, Mail, MapPin, Save, ShieldCheck, Trash2 } from "lucide-react";
import { useRef, useState, type ChangeEvent, type SubmitEvent } from "react";
import { toast } from "sonner";
import { Field, SelectField } from "@/components/auth/form-bits";
import { CategoryIcon, formatDate, PageHeader } from "@/components/dashboard-bits";
import { ThemeOptions } from "@/components/theme-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import { useUser } from "@/components/user-provider";
import { api, ApiError, del, patch } from "@/lib/api";
import { CITIES, DEFAULT_CITY } from "@/lib/cities";
import {
  GENDERS,
  INTERESTS,
  LANGUAGES,
  latestBirthDate,
  MAX_BIO,
  MAX_INTERESTS,
  MAX_PHOTO_BYTES,
} from "@/lib/profile";
import { ROLE_LABEL } from "@/lib/roles";
import type { Gender, Language, User } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProfileForm() {
  const { user, setUser, loading } = useUser();

  if (loading || !user) {
    return (
      <div className="grid grid-cols-1 gap-6">
        <Skeleton className="h-16 w-72" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }
  return <ProfileEditor key={user.id} user={user} setUser={setUser} />;
}

interface FormState {
  full_name: string;
  phone: string;
  city: string;
  area: string;
  gender: Gender | "";
  date_of_birth: string;
  preferred_language: Language | "";
  interests: string[];
  bio: string;
}

function fromUser(user: User): FormState {
  return {
    full_name: user.full_name,
    phone: user.phone ?? "",
    city: user.city ?? DEFAULT_CITY,
    area: user.area ?? "",
    gender: user.gender ?? "",
    date_of_birth: user.date_of_birth ?? "",
    preferred_language: user.preferred_language ?? "",
    interests: user.interests ?? [],
    bio: user.bio ?? "",
  };
}

/** What counts towards a complete profile, with a short label for what's still missing. */
function completeness(user: User, form: FormState) {
  const checks: [boolean, string][] = [
    [Boolean(user.photo_url), "photo"],
    [Boolean(form.phone.trim()), "phone"],
    [Boolean(form.area.trim()), "area"],
    [Boolean(form.gender), "gender"],
    [Boolean(form.date_of_birth), "date of birth"],
    [Boolean(form.preferred_language), "language"],
    [form.interests.length > 0, "interests"],
    [Boolean(form.bio.trim()), "bio"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([ok]) => !ok).map(([, l]) => l) };
}

function ProfileEditor({ user, setUser }: { user: User; setUser: (u: User) => void }) {
  const isCustomer = user.role === "customer";
  const [form, setForm] = useState<FormState>(() => fromUser(user));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.full_name.trim().length < 2) {
      setErrors({ full_name: "Enter your full name" });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        city: form.city,
        area: form.area.trim() || null,
      };
      if (isCustomer) {
        Object.assign(body, {
          gender: form.gender || null,
          date_of_birth: form.date_of_birth || null,
          preferred_language: form.preferred_language || null,
          interests: form.interests,
          bio: form.bio.trim() || null,
        });
      }
      const updated = await patch<User>("/auth/me", body);
      setUser(updated);
      setForm(fromUser(updated));
      toast.success("Profile saved");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        toast.error(err.message);
      }
    } finally {
      setSaving(false);
    }
  }

  const original = fromUser(user);
  const dirty = JSON.stringify(form) !== JSON.stringify(original);
  const { percent, missing } = completeness(user, form);

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Your profile"
        description={
          isCustomer
            ? "Add as much or as little as you like. Shops only ever see totals, like how many viewers are 25–34, never your details."
            : "Keep your details up to date."
        }
      />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="grid h-fit gap-6">
          <Card className="items-center gap-3 overflow-hidden p-0 pb-6 text-center">
            <div className="h-20 w-full bg-gradient-to-r from-cover-from via-cover-via to-cover-to" aria-hidden="true" />
            <PhotoPicker user={user} setUser={setUser} />
            <div className="px-6">
              <p className="text-lg font-bold">{user.full_name}</p>
              <Badge variant="secondary" className="mt-1.5">
                <ShieldCheck aria-hidden="true" /> {ROLE_LABEL[user.role]}
              </Badge>
            </div>
            <dl className="mt-1 grid w-full gap-2 px-6 text-left text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                <dt className="sr-only">Email</dt>
                <dd className="truncate">{user.email}</dd>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                <dt className="sr-only">Location</dt>
                <dd className="truncate">{[user.area, user.city].filter(Boolean).join(", ") || "No area yet"}</dd>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                <dt className="sr-only">Member since</dt>
                <dd>Joined {formatDate(user.created_at)}</dd>
              </div>
            </dl>
          </Card>

          {isCustomer && (
            <Card className="gap-3 p-5">
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-semibold">Profile complete</p>
                <p className="font-heading text-2xl font-bold tabular-nums">{percent}%</p>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Profile complete"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-spark-from to-spark-to transition-[width] duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {missing.length ? `Still to add: ${missing.join(", ")}.` : "Everything's filled in. Nice!"}
              </p>
            </Card>
          )}

          <Card className="gap-4 p-5">
            <SectionTitle title="Theme" description="Saved on this device." />
            <ThemeOptions />
          </Card>
        </div>

        <form onSubmit={onSubmit} noValidate className="grid gap-6 pb-20 lg:pb-0">
          <Card className="gap-5 p-6">
            <SectionTitle title="Basics" description="How shops and AasPass reach you." />
            <Field
              label="Full name"
              autoComplete="name"
              value={form.full_name}
              onChange={(e) => set("full_name", e.target.value)}
              error={errors.full_name}
              required
            />
            <Field label="Email" value={user.email} disabled hint="Email can't be changed yet." />
            <Field
              label="Phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              optional
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              error={errors.phone}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                label="City"
                autoComplete="address-level2"
                options={CITIES}
                value={form.city}
                onChange={(e) => set("city", e.target.value)}
                error={errors.city}
                required
              />
              <Field
                label="Area"
                autoComplete="address-level3"
                optional
                placeholder="e.g. Satellite"
                value={form.area}
                onChange={(e) => set("area", e.target.value)}
                error={errors.area}
              />
            </div>
          </Card>

          {isCustomer && (
            <Card className="gap-6 p-6">
              <SectionTitle
                title="About you"
                description="All optional. It helps nearby shops plan better offers for people like you."
              />

              <ChoiceGroup
                legend="Gender"
                options={GENDERS.map((g) => ({ value: g.value, label: g.label }))}
                value={form.gender}
                onChange={(v) => set("gender", v as Gender | "")}
                error={errors.gender}
              />

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Date of birth"
                  type="date"
                  autoComplete="bday"
                  optional
                  min="1900-01-01"
                  max={latestBirthDate()}
                  value={form.date_of_birth}
                  onChange={(e) => set("date_of_birth", e.target.value)}
                  error={errors.date_of_birth}
                  hint="Only your age group is ever shown to shops."
                />
              </div>

              <ChoiceGroup
                legend="Preferred language"
                options={LANGUAGES.map((l) => ({ value: l.value, label: l.native, sub: l.value === "en" ? undefined : l.label }))}
                value={form.preferred_language}
                onChange={(v) => set("preferred_language", v as Language | "")}
                error={errors.preferred_language}
              />

              <fieldset className="grid gap-2.5">
                <legend className="mb-2.5 text-sm font-medium">
                  Interests <span className="font-normal text-muted-foreground">(up to {MAX_INTERESTS})</span>
                </legend>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                  {INTERESTS.map((it, i) => {
                    const on = form.interests.includes(it.value);
                    const full = !on && form.interests.length >= MAX_INTERESTS;
                    return (
                      <label
                        key={it.value}
                        className={cn(
                          "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border p-2.5 pr-3 text-sm font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                          on ? "border-primary bg-primary/8" : "hover:bg-muted/60",
                          full && "cursor-not-allowed opacity-50",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={on}
                          disabled={full}
                          onChange={() =>
                            set("interests", on ? form.interests.filter((x) => x !== it.value) : [...form.interests, it.value])
                          }
                        />
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-lg text-white",
                            INTEREST_COLOURS[i % INTEREST_COLOURS.length],
                          )}
                        >
                          <CategoryIcon name={it.icon} className="size-4" />
                        </span>
                        <span className="flex-1">{it.label}</span>
                        <span
                          className={cn(
                            "grid size-5 place-items-center rounded-full border",
                            on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                          )}
                          aria-hidden="true"
                        >
                          {on && <Check className="size-3.5" />}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {errors.interests && <p className="text-sm text-destructive">{errors.interests}</p>}
              </fieldset>

              <div className="grid gap-2">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="profile-bio" className="text-sm font-medium">
                    Short bio <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
                    {form.bio.length}/{MAX_BIO}
                  </span>
                </div>
                <Textarea
                  id="profile-bio"
                  rows={3}
                  maxLength={MAX_BIO}
                  placeholder="e.g. Weekend foodie, always hunting for sneaker deals."
                  value={form.bio}
                  onChange={(e) => set("bio", e.target.value)}
                  aria-invalid={Boolean(errors.bio)}
                />
                {errors.bio && <p className="text-sm text-destructive">{errors.bio}</p>}
              </div>
            </Card>
          )}

          <div className="sticky bottom-16 z-10 -mx-1 flex items-center justify-end gap-3 rounded-xl border bg-background/90 p-3 shadow-lg backdrop-blur lg:bottom-4">
            <p className="mr-auto text-sm text-muted-foreground">{dirty ? "You have unsaved changes." : "All changes saved."}</p>
            {dirty && (
              <Button type="button" variant="ghost" onClick={() => setForm(original)} disabled={saving}>
                Undo
              </Button>
            )}
            <Button type="submit" disabled={saving || !dirty}>
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}

const INTEREST_COLOURS = ["bg-cover-to", "bg-[#7b2ff7]", "bg-[#d63a78]", "bg-[#0f9d94]", "bg-[#e08a0f]"];

function SectionTitle({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="font-heading text-lg font-bold">{title}</h2>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

/** Pill radio buttons with a "clear" option, since every detail here is optional. */
function ChoiceGroup({
  legend,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  options: { value: string; label: string; sub?: string }[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium">
        {legend} <span className="font-normal text-muted-foreground">(optional)</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label
              key={o.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted/60",
              )}
            >
              <input
                type="radio"
                className="sr-only"
                name={legend}
                value={o.value}
                checked={on}
                onChange={() => onChange(o.value)}
              />
              {on && <Check className="size-4" aria-hidden="true" />}
              {o.label}
              {o.sub && <span className={cn("text-xs", on ? "opacity-80" : "text-muted-foreground")}>{o.sub}</span>}
            </label>
          );
        })}
        {value && (
          <Button type="button" variant="ghost" className="min-h-11 rounded-full" onClick={() => onChange("")}>
            Clear
          </Button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </fieldset>
  );
}

function PhotoPicker({ user, setUser }: { user: User; setUser: (u: User) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Pick a JPEG, PNG or WebP photo.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error("That photo is over 3 MB. Pick a smaller one.");
      return;
    }
    const body = new FormData();
    body.append("file", file);
    setBusy("upload");
    try {
      setUser(await api<User>("/auth/me/photo", { method: "POST", body }));
      toast.success("Photo updated");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't upload the photo");
    } finally {
      setBusy(null);
    }
  }

  async function onRemove() {
    setBusy("remove");
    try {
      setUser(await del<User>("/auth/me/photo"));
      toast.success("Photo removed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't remove the photo");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="-mt-14 grid justify-items-center gap-3">
      <div className="relative">
        <UserAvatar
          name={user.full_name}
          photoUrl={user.photo_url}
          className="size-28 ring-4 ring-card"
          textClassName="text-3xl"
        />
        <Button
          type="button"
          size="icon"
          className="absolute -right-1 bottom-1 size-10 rounded-full shadow-md"
          onClick={() => input.current?.click()}
          disabled={busy !== null}
          aria-label={user.photo_url ? "Change profile photo" : "Add profile photo"}
        >
          {busy === "upload" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Camera aria-hidden="true" />}
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onPick}
      />
      <div className="flex gap-1">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} disabled={busy !== null}>
          <Camera aria-hidden="true" /> {user.photo_url ? "Change photo" : "Add photo"}
        </Button>
        {user.photo_url && (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove} disabled={busy !== null}>
            {busy === "remove" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
            Remove
          </Button>
        )}
      </div>
      <p className="px-6 text-xs text-muted-foreground">JPEG, PNG or WebP, up to 3 MB. Only logged-in AasPass users can see it.</p>
    </div>
  );
}
