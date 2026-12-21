import { Link } from "expo-router";
import { ArrowRight, Check, ShoppingBag, Store } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { SelectField } from "@/components/sheet";
import { Button, Field, FormAlert, PasswordField, Txt } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { API_URL } from "@/lib/config";
import { CITIES } from "@/lib/constants";
import { useTheme } from "@/lib/theme";

interface FormState {
  full_name: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  password: string;
}

const EMPTY: FormState = { full_name: "", email: "", phone: "", city: "", area: "", password: "" };
const CITY_OPTIONS = CITIES.map((c) => ({ value: c as string, label: c as string }));

function passwordChecks(password: string) {
  return [
    { label: "At least 8 characters", ok: password.length >= 8 },
    { label: "A letter", ok: /[a-z]/i.test(password) },
    { label: "A number", ok: /\d/.test(password) },
  ];
}

/** Signup for customers and shopkeepers (merchants). Admins are made by an admin. */
export default function SignupScreen() {
  const { colors } = useTheme();
  const { register } = useAuth();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [role, setRole] = useState<"customer" | "shopkeeper">("customer");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const set = (key: keyof FormState) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (form.full_name.trim().length < 2) errors.full_name = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = "Enter a valid email, like name@example.com";
    if (!form.city) errors.city = "Choose your city";
    if (form.phone && !/^[+\d][\d\s-]{6,19}$/.test(form.phone.trim())) errors.phone = "Enter a valid phone number";
    if (!passwordChecks(form.password).every((c) => c.ok)) errors.password = "Use at least 8 characters with a letter and a number";
    return errors;
  }

  async function onSubmit() {
    const errors = validate();
    setFieldErrors(errors);
    setFormError(Object.keys(errors).length ? "Please fix the highlighted fields." : null);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await register({
        role,
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        city: form.city,
        area: form.area.trim() || null,
        password: form.password,
      });
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError(0, `Can't reach ${API_URL}. Is the backend running?`);
      setFieldErrors(apiError.fieldErrors);
      setFormError(apiError.message);
      setSubmitting(false);
    }
  }

  const checks = passwordChecks(form.password);

  return (
    <View>
      <Txt heading size={30} weight="800">
        Create your account
      </Txt>
      <Txt muted style={{ marginTop: 8 }}>
        {role === "customer"
          ? "Free for shoppers. Find nearby shops, reels and live offers."
          : "Free for shop owners. List your shop, post offers and reels, and see who views them."}
      </Txt>

      <View style={{ marginTop: 22, flexDirection: "row", gap: 10 }} accessibilityRole="radiogroup">
        {([
          { value: "customer", label: "I shop", icon: ShoppingBag },
          { value: "shopkeeper", label: "I own a shop", icon: Store },
        ] as const).map(({ value, label, icon: Icon }) => {
          const on = role === value;
          return (
            <Pressable
              key={value}
              onPress={() => setRole(value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                minHeight: 48,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: on ? colors.primary : colors.input,
                backgroundColor: on ? colors.hotSoft : colors.card,
              }}
            >
              <Icon size={18} color={on ? colors.primary : colors.mutedForeground} />
              <Txt size={14} weight="700" color={on ? colors.primary : colors.foreground}>
                {label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 22, gap: 18 }}>
        {formError ? <FormAlert message={formError} /> : null}
        <Field label="Full name" value={form.full_name} onChangeText={set("full_name")} autoComplete="name" textContentType="name" error={fieldErrors.full_name} />
        <Field
          label="Email"
          value={form.email}
          onChangeText={set("email")}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          error={fieldErrors.email}
        />
        <Field label="Phone" optional value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" autoComplete="tel" error={fieldErrors.phone} />
        <SelectField label="City" value={form.city} options={CITY_OPTIONS} onChange={set("city")} placeholder="Choose your city" error={fieldErrors.city} />
        <Field label="Area" optional value={form.area} onChangeText={set("area")} placeholder="e.g. Satellite" error={fieldErrors.area} />
        <View style={{ gap: 8 }}>
          <PasswordField label="Password" value={form.password} onChangeText={set("password")} autoComplete="new-password" textContentType="newPassword" error={fieldErrors.password} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4 }}>
            {checks.map((c) => (
              <View key={c.label} style={{ flexDirection: "row", alignItems: "center", gap: 4 }} accessibilityLabel={`${c.label}${c.ok ? " (done)" : " (not yet)"}`}>
                <Check size={14} color={c.ok ? colors.success : colors.mutedForeground} style={{ opacity: c.ok ? 1 : 0.4 }} />
                <Txt size={12} color={c.ok ? colors.success : colors.mutedForeground}>
                  {c.label}
                </Txt>
              </View>
            ))}
          </View>
        </View>
        <Button
          title={submitting ? "Creating account…" : role === "customer" ? "Create customer account" : "Create shopkeeper account"}
          iconRight={submitting ? undefined : ArrowRight}
          size="lg"
          loading={submitting}
          onPress={onSubmit}
          style={{ marginTop: 4 }}
        />
      </View>

      <Txt size={14} muted center style={{ marginTop: 24 }}>
        Already have an account?{" "}
        <Link href="/login" replace>
          <Txt size={14} weight="600" color={colors.primary}>
            Log in
          </Txt>
        </Link>
      </Txt>
    </View>
  );
}
