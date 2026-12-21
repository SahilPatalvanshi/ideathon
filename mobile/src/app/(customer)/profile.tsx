import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { CalendarDays, Camera, Check, Mail, MapPin, Save, ShieldCheck, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { CategoryIcon, UserAvatar } from "@/components/brand";
import { Screen } from "@/components/screen";
import { SelectField } from "@/components/sheet";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Field, FieldError, IconButton, PageHeader, Txt } from "@/components/ui";
import { api, ApiError, del, patch } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { CITIES, DEFAULT_CITY, GENDERS, INTERESTS, LANGUAGES, latestBirthDate, MAX_BIO, MAX_INTERESTS, MAX_PHOTO_BYTES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { FONTS, useTheme } from "@/lib/theme";
import type { Gender, Language, User } from "@/lib/types";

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

const INTEREST_COLOURS = ["#e2561a", "#7c3aed", "#d63a78", "#0f9d94", "#e08a0f"];
const CITY_OPTIONS = CITIES.map((c) => ({ value: c as string, label: c as string }));

export default function ProfileScreen() {
  const user = useUser();
  return <ProfileEditor key={user.id} user={user} setUser={user.setUser} />;
}

function ProfileEditor({ user, setUser }: { user: User; setUser: (u: User) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [form, setForm] = useState<FormState>(() => fromUser(user));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function onSave() {
    const errs: Record<string, string> = {};
    if (form.full_name.trim().length < 2) errs.full_name = "Enter your full name";
    if (form.date_of_birth) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date_of_birth) || Number.isNaN(Date.parse(form.date_of_birth))) {
        errs.date_of_birth = "Use the form YYYY-MM-DD, e.g. 1998-04-21";
      } else if (form.date_of_birth > latestBirthDate() || form.date_of_birth < "1900-01-01") {
        errs.date_of_birth = "You need to be at least 13";
      }
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const updated = await patch<User>("/auth/me", {
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        city: form.city,
        area: form.area.trim() || null,
        gender: form.gender || null,
        date_of_birth: form.date_of_birth || null,
        preferred_language: form.preferred_language || null,
        interests: form.interests,
        bio: form.bio.trim() || null,
      });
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
    <View style={{ flex: 1 }}>
      <Screen>
        <PageHeader
          eyebrow="Account"
          title="Your profile"
          description="Add as much or as little as you like. Shops only ever see totals, like how many viewers are 25–34, never your details."
        />

        <View style={{ gap: 20, paddingBottom: 80 }}>
          <Card padded={false} style={{ overflow: "hidden", alignItems: "center", paddingBottom: 20 }}>
            <LinearGradient colors={colors.cover} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 80, alignSelf: "stretch" }} />
            <PhotoPicker user={user} setUser={setUser} />
            <Txt heading size={18} weight="700" style={{ marginTop: 10 }}>
              {user.full_name}
            </Txt>
            <View style={[styles.row, { marginTop: 6 }]}>
              <ShieldCheck size={14} color={colors.secondaryForeground} />
              <Badge label="Customer" />
            </View>
            <View style={{ alignSelf: "stretch", paddingHorizontal: 20, gap: 8, marginTop: 12 }}>
              <InfoRow icon={<Mail size={16} color={colors.mutedForeground} />} text={user.email} />
              <InfoRow icon={<MapPin size={16} color={colors.mutedForeground} />} text={[user.area, user.city].filter(Boolean).join(", ") || "No area yet"} />
              <InfoRow icon={<CalendarDays size={16} color={colors.mutedForeground} />} text={`Joined ${formatDate(user.created_at)}`} />
            </View>
          </Card>

          <Card style={{ gap: 10 }}>
            <View style={[styles.row, { justifyContent: "space-between" }]}>
              <Txt size={14} weight="600">
                Profile complete
              </Txt>
              <Txt heading size={24} weight="700">
                {percent}%
              </Txt>
            </View>
            <View style={[styles.track, { backgroundColor: colors.muted }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }}>
              <LinearGradient colors={colors.progress} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: "100%", width: `${percent}%`, borderRadius: 999 }} />
            </View>
            <Txt size={12} muted>
              {missing.length ? `Still to add: ${missing.join(", ")}.` : "Everything's filled in. Nice!"}
            </Txt>
          </Card>

          <Card style={{ gap: 18 }}>
            <SectionHead title="Basics" description="How shops and AasPass reach you." />
            <Field label="Full name" value={form.full_name} onChangeText={(v) => set("full_name", v)} autoComplete="name" error={errors.full_name} />
            <Field label="Email" value={user.email} editable={false} hint="Email can't be changed yet." />
            <Field label="Phone" optional value={form.phone} onChangeText={(v) => set("phone", v)} keyboardType="phone-pad" autoComplete="tel" error={errors.phone} />
            <SelectField label="City" value={form.city} options={CITY_OPTIONS} onChange={(v) => set("city", v)} error={errors.city} />
            <Field label="Area" optional value={form.area} onChangeText={(v) => set("area", v)} placeholder="e.g. Satellite" error={errors.area} />
          </Card>

          <Card style={{ gap: 22 }}>
            <SectionHead title="About you" description="All optional. It helps nearby shops plan better offers for people like you." />

            <ChoiceGroup legend="Gender" options={GENDERS} value={form.gender} onChange={(v) => set("gender", v as Gender | "")} error={errors.gender} />

            <Field
              label="Date of birth"
              optional
              value={form.date_of_birth}
              onChangeText={(v) => set("date_of_birth", v.trim())}
              placeholder="YYYY-MM-DD"
              keyboardType={Platform.OS === "web" ? "default" : "numbers-and-punctuation"}
              maxLength={10}
              hint="Only your age group is ever shown to shops."
              error={errors.date_of_birth}
            />

            <ChoiceGroup
              legend="Preferred language"
              options={LANGUAGES.map((l) => ({ value: l.value, label: l.native, sub: l.value === "en" ? undefined : l.label }))}
              value={form.preferred_language}
              onChange={(v) => set("preferred_language", v as Language | "")}
              error={errors.preferred_language}
            />

            <View style={{ gap: 10 }}>
              <Txt size={14} weight="500">
                Interests <Txt size={14} muted>(up to {MAX_INTERESTS})</Txt>
              </Txt>
              {INTERESTS.map((it, i) => {
                const on = form.interests.includes(it.value);
                const full = !on && form.interests.length >= MAX_INTERESTS;
                return (
                  <Pressable
                    key={it.value}
                    disabled={full}
                    onPress={() => set("interests", on ? form.interests.filter((x) => x !== it.value) : [...form.interests, it.value])}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on, disabled: full }}
                    style={[
                      styles.interest,
                      { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary + "14" : "transparent", opacity: full ? 0.5 : 1 },
                    ]}
                  >
                    <View style={[styles.interestIcon, { backgroundColor: INTEREST_COLOURS[i % INTEREST_COLOURS.length] }]}>
                      <CategoryIcon name={it.icon} size={16} color="#fff" />
                    </View>
                    <Txt size={14} weight="500" style={{ flex: 1 }}>
                      {it.label}
                    </Txt>
                    <View style={[styles.check, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : "transparent" }]}>
                      {on ? <Check size={14} color={colors.primaryForeground} /> : null}
                    </View>
                  </Pressable>
                );
              })}
              {errors.interests ? <FieldError message={errors.interests} /> : null}
            </View>

            <View style={{ gap: 8 }}>
              <View style={[styles.row, { justifyContent: "space-between" }]}>
                <Txt size={14} weight="500">
                  Short bio <Txt size={14} muted>(optional)</Txt>
                </Txt>
                <Txt size={12} muted>
                  {form.bio.length}/{MAX_BIO}
                </Txt>
              </View>
              <TextInput
                value={form.bio}
                onChangeText={(v) => set("bio", v)}
                multiline
                maxLength={MAX_BIO}
                placeholder="e.g. Weekend foodie, always hunting for sneaker deals."
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel="Short bio"
                style={[
                  styles.bio,
                  { backgroundColor: colors.card, borderColor: errors.bio ? colors.destructive : colors.input, color: colors.foreground, fontFamily: FONTS.body["400"] },
                ]}
              />
              {errors.bio ? <FieldError message={errors.bio} /> : null}
            </View>
          </Card>
        </View>
      </Screen>

      <View style={[styles.saveBar, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Txt size={14} muted style={{ flex: 1 }}>
          {dirty ? "You have unsaved changes." : "All changes saved."}
        </Txt>
        {dirty ? <Button title="Undo" variant="ghost" onPress={() => setForm(original)} disabled={saving} /> : null}
        <Button title={saving ? "Saving…" : "Save changes"} icon={Save} loading={saving} disabled={!dirty} onPress={() => void onSave()} />
      </View>
    </View>
  );
}

function InfoRow({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View style={styles.row}>
      {icon}
      <Txt size={14} muted numberOfLines={1} style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

function SectionHead({ title, description }: { title: string; description: string }) {
  return (
    <View>
      <Txt heading size={18} weight="700">
        {title}
      </Txt>
      <Txt size={14} muted>
        {description}
      </Txt>
    </View>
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
  const { colors } = useTheme();
  return (
    <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel={legend}>
      <Txt size={14} weight="500">
        {legend} <Txt size={14} muted>(optional)</Txt>
      </Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.pill, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : "transparent" }]}
            >
              {on ? <Check size={16} color={colors.primaryForeground} /> : null}
              <Txt size={14} weight="500" color={on ? colors.primaryForeground : colors.foreground}>
                {o.label}
              </Txt>
              {o.sub ? (
                <Txt size={12} color={on ? colors.primaryForeground : colors.mutedForeground} style={{ opacity: on ? 0.8 : 1 }}>
                  {o.sub}
                </Txt>
              ) : null}
            </Pressable>
          );
        })}
        {value ? <Button title="Clear" variant="ghost" onPress={() => onChange("")} /> : null}
      </View>
      {error ? <FieldError message={error} /> : null}
    </View>
  );
}

function PhotoPicker({ user, setUser }: { user: User; setUser: (u: User) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);

  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const type = asset.mimeType ?? "image/jpeg";
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)) {
      toast.error("Pick a JPEG, PNG or WebP photo.");
      return;
    }
    if (asset.fileSize && asset.fileSize > MAX_PHOTO_BYTES) {
      toast.error("That photo is over 3 MB. Pick a smaller one.");
      return;
    }
    const body = new FormData();
    if (Platform.OS === "web" && asset.file) body.append("file", asset.file);
    else body.append("file", { uri: asset.uri, name: asset.fileName ?? "photo.jpg", type } as unknown as Blob);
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

  async function remove() {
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
    <View style={{ marginTop: -56, alignItems: "center", gap: 12 }}>
      <View>
        <View style={{ borderWidth: 4, borderColor: colors.card, borderRadius: 60 }}>
          <UserAvatar name={user.full_name} photoUrl={user.photo_url} size={112} />
        </View>
        <IconButton
          icon={Camera}
          label={user.photo_url ? "Change profile photo" : "Add profile photo"}
          onPress={() => void pick()}
          background={colors.primary}
          color={colors.primaryForeground}
          size={40}
          iconSize={18}
          style={{ position: "absolute", right: -2, bottom: 6 }}
        />
      </View>
      <View style={styles.row}>
        <Button title={user.photo_url ? "Change photo" : "Add photo"} icon={Camera} variant="outline" size="sm" disabled={busy !== null} loading={busy === "upload"} onPress={() => void pick()} />
        {user.photo_url ? <Button title="Remove" icon={Trash2} variant="ghost" size="sm" disabled={busy !== null} loading={busy === "remove"} onPress={() => void remove()} /> : null}
      </View>
      <Txt size={12} muted center style={{ paddingHorizontal: 24 }}>
        JPEG, PNG or WebP, up to 3 MB. Only logged-in AasPass users can see it.
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  track: { height: 10, borderRadius: 999, overflow: "hidden" },
  interest: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 50, borderWidth: 1, borderRadius: 14, padding: 10 },
  interestIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  check: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, borderWidth: 1, borderRadius: 999, paddingHorizontal: 16 },
  bio: { minHeight: 84, borderWidth: 1, borderRadius: 14, padding: 12, fontSize: 15, textAlignVertical: "top" },
  saveBar: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
