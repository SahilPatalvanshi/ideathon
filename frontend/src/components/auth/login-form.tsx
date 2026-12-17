"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Loader2, ShieldCheck, Store, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { Field, FormAlert, PasswordField } from "@/components/auth/form-bits";
import { Button } from "@/components/ui/button";
import { ApiError, post } from "@/lib/api";
import { ROLE_HOME, roleForPath, safeNextPath } from "@/lib/roles";
import type { User } from "@/lib/types";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@example.com", password: "Admin@123", icon: ShieldCheck },
  { label: "Shopkeeper", email: "shopkeeper1@example.com", password: "Shop@123", icon: Store },
  { label: "Customer", email: "customer1@example.com", password: "Customer@123", icon: UserRound },
];

const showDemo = process.env.NODE_ENV !== "production";

export function LoginForm() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const loggedOut = params.get("loggedOut") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (formError) alertRef.current?.focus();
  }, [formError]);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!email.trim()) errors.email = "Enter your email address";
    if (!password) errors.password = "Enter your password";
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      const user = await post<User>("/auth/login", { email: email.trim(), password });
      const target = next && roleForPath(next) === user.role ? next : ROLE_HOME[user.role];
      // Full page load so the new session starts with a clean slate.
      window.location.assign(target);
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError(0, "Network error. Is the backend running?");
      setFieldErrors(apiError.fieldErrors);
      setFormError(apiError.message);
      setPassword("");
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Welcome back</h1>
      <p className="mt-2 text-muted-foreground">Log in to see your shops, reels and offers.</p>

      {loggedOut && !formError && (
        <p role="status" className="mt-6 flex items-center gap-2 rounded-xl bg-success-soft px-4 py-3 text-sm font-medium text-success">
          <CheckCircle2 className="size-4" aria-hidden="true" /> You&apos;ve been logged out.
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-5">
        {formError && <FormAlert ref={alertRef} message={formError} />}
        <Field
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          required
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          required
        />
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" /> Logging in…
            </>
          ) : (
            <>
              Log in <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-primary underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>

      {showDemo && (
        <section aria-labelledby="demo-title" className="mt-10 rounded-2xl border border-dashed bg-card/60 p-4">
          <h2 id="demo-title" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Demo accounts (development only)
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map(({ label, email: demoEmail, password: demoPassword, icon: Icon }) => (
              <Button
                key={label}
                type="button"
                variant="outline"
                className="h-auto flex-col gap-1 rounded-xl py-3"
                onClick={() => {
                  setEmail(demoEmail);
                  setPassword(demoPassword);
                  setFieldErrors({});
                  setFormError(null);
                }}
              >
                <Icon className="size-5 text-brand" aria-hidden="true" />
                <span className="text-xs font-semibold">{label}</span>
              </Button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Fills in the form. Press Log in to continue.</p>
        </section>
      )}
    </div>
  );
}
