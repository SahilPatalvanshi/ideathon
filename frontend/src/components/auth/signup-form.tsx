"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { Field, FormAlert, PasswordField, SelectField } from "@/components/auth/form-bits";
import { SectionIcon, type SectionIconName } from "@/components/landing/section-icon";
import { Button } from "@/components/ui/button";
import { ApiError, post } from "@/lib/api";
import { CITIES } from "@/lib/cities";
import { ROLE_HOME } from "@/lib/roles";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

type SignupRole = "customer" | "shopkeeper";

const ROLE_OPTIONS: { value: SignupRole; title: string; text: string; icon: SectionIconName }[] = [
  { value: "customer", title: "I'm a Customer", text: "Find nearby shops, reels and live offers.", icon: "customer" },
  { value: "shopkeeper", title: "I'm a Merchant", text: "Put your shop, reels and offers online for free.", icon: "merchant" },
];

interface FormState {
  full_name: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  password: string;
}

const EMPTY: FormState = { full_name: "", email: "", phone: "", city: "", area: "", password: "" };

function passwordChecks(password: string) {
  return [
    { label: "At least 8 characters", ok: password.length >= 8 },
    { label: "A letter", ok: /[a-z]/i.test(password) },
    { label: "A number", ok: /\d/.test(password) },
  ];
}

export function SignupForm() {
  const params = useSearchParams();
  const [role, setRole] = useState<SignupRole>(params.get("role") === "shopkeeper" ? "shopkeeper" : "customer");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (formError) alertRef.current?.focus();
  }, [formError]);

  const update = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (form.full_name.trim().length < 2) errors.full_name = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = "Enter a valid email, like name@example.com";
    if (!form.city) errors.city = "Choose your city";
    if (form.phone && !/^[+\d][\d\s-]{6,19}$/.test(form.phone.trim())) errors.phone = "Enter a valid phone number";
    if (!passwordChecks(form.password).every((c) => c.ok)) errors.password = "Use at least 8 characters with a letter and a number";
    return errors;
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    setFormError(Object.keys(errors).length ? "Please fix the highlighted fields." : null);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      const user = await post<User>("/auth/register", {
        role,
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        city: form.city,
        area: form.area.trim() || null,
        password: form.password,
      });
      window.location.assign(ROLE_HOME[user.role]);
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError(0, "Network error. Is the backend running?");
      setFieldErrors(apiError.fieldErrors);
      setFormError(apiError.message);
      setSubmitting(false);
    }
  }

  const checks = passwordChecks(form.password);

  return (
    <div>
      <Link href="/" className="inline-flex items-center gap-1 rounded font-medium underline underline-offset-4">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back
      </Link>
      <h1 className="mt-3 text-[2rem] font-bold leading-tight tracking-tight">Create your account</h1>
      <p className="mt-2 text-muted-foreground">It&apos;s free for Customers and Merchants.</p>

      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4">
        {formError && <FormAlert ref={alertRef} message={formError} />}

        <fieldset>
          <legend className="sr-only">Account type</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLE_OPTIONS.map(({ value, title, text, icon }) => {
              const checked = role === value;
              return (
                <label
                  key={value}
                  className={cn(
                    "relative flex cursor-pointer flex-col gap-2 rounded-[1.125rem] border-2 bg-field p-4 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                    checked ? "border-(--go-bg)" : "border-(--search-line) hover:border-(--go-bg)/50",
                  )}
                >
                  <input
                    type="radio"
                    name="role"
                    value={value}
                    checked={checked}
                    onChange={() => setRole(value)}
                    className="sr-only"
                  />
                  <SectionIcon name={icon} className="size-12" />
                  <span className="font-bold">{title}</span>
                  <span className="text-xs leading-snug text-muted-foreground">{text}</span>
                  {checked && (
                    <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-(--go-bg) text-white">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        <Field
          label="Full name"
          name="full_name"
          autoComplete="name"
          value={form.full_name}
          onChange={update("full_name")}
          error={fieldErrors.full_name}
          required
        />
        <Field
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={update("email")}
          error={fieldErrors.email}
          required
        />
        <Field
          label="Phone"
          type="tel"
          name="phone"
          autoComplete="tel"
          inputMode="tel"
          optional
          value={form.phone}
          onChange={update("phone")}
          error={fieldErrors.phone}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="City"
            name="city"
            autoComplete="address-level2"
            placeholder="Choose your city"
            options={CITIES}
            value={form.city}
            onChange={update("city")}
            error={fieldErrors.city}
            required
          />
          <Field
            label="Area"
            name="area"
            autoComplete="address-level3"
            placeholder="e.g. Satellite"
            optional
            value={form.area}
            onChange={update("area")}
            error={fieldErrors.area}
          />
        </div>
        <div className="grid gap-2">
          <PasswordField
            label="Password"
            name="password"
            autoComplete="new-password"
            value={form.password}
            onChange={update("password")}
            error={fieldErrors.password}
            required
          />
          <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Password requirements">
            {checks.map((c) => (
              <li
                key={c.label}
                className={cn("flex items-center gap-1 text-xs", c.ok ? "text-success" : "text-muted-foreground")}
              >
                <Check className={cn("size-3.5", !c.ok && "opacity-40")} aria-hidden="true" />
                {c.label}
                <span className="sr-only">{c.ok ? " (done)" : " (not yet)"}</span>
              </li>
            ))}
          </ul>
        </div>

        <Button type="submit" size="lg" className="mt-1 h-13 w-full rounded-[0.875rem] font-bold" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" /> Creating account…
            </>
          ) : (
            <>
              Create account <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-foreground underline underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
