import { Link } from "expo-router";
import { ArrowRight, CircleCheck } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Button, Field, FormAlert, PasswordField, Txt } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/lib/theme";

export default function LoginScreen() {
  const { colors } = useTheme();
  const { login, notice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    const errors: Record<string, string> = {};
    if (!email.trim()) errors.email = "Enter your email address";
    if (!password) errors.password = "Enter your password";
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      // The root layout switches to the customer screens.
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError(0, `Can't reach ${API_URL}. Is the backend running?`);
      setFieldErrors(apiError.fieldErrors);
      setFormError(apiError.message);
      setPassword("");
      setSubmitting(false);
    }
  }

  const success = notice === "You've been logged out.";

  return (
    <View>
      <Txt heading size={30} weight="800">
        Welcome back
      </Txt>
      <Txt muted style={{ marginTop: 8 }}>
        Log in to see your shops, reels and offers.
      </Txt>

      {notice && !formError ? (
        success ? (
          <View
            accessibilityRole="alert"
            style={{ marginTop: 20, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, backgroundColor: colors.successSoft, padding: 12 }}
          >
            <CircleCheck size={16} color={colors.success} />
            <Txt size={14} weight="500" color={colors.success}>
              {notice}
            </Txt>
          </View>
        ) : (
          <View style={{ marginTop: 20 }}>
            <FormAlert message={notice} />
          </View>
        )
      ) : null}

      <View style={{ marginTop: 28, gap: 18 }}>
        {formError ? <FormAlert message={formError} /> : null}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          textContentType="emailAddress"
          returnKeyType="next"
          error={fieldErrors.email}
        />
        <PasswordField
          label="Password"
          value={password}
          onChangeText={setPassword}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
          error={fieldErrors.password}
        />
        <Button
          title={submitting ? "Logging in…" : "Log in"}
          iconRight={submitting ? undefined : ArrowRight}
          size="lg"
          loading={submitting}
          onPress={onSubmit}
          style={{ marginTop: 4 }}
        />
      </View>

      <Txt size={14} muted center style={{ marginTop: 24 }}>
        New here?{" "}
        <Link href="/signup" replace>
          <Txt size={14} weight="600" color={colors.primary}>
            Create an account
          </Txt>
        </Link>
      </Txt>
    </View>
  );
}
