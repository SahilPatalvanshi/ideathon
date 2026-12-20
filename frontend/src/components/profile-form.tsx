"use client";

import { CalendarDays, Loader2, Mail, Save, ShieldCheck } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { toast } from "sonner";
import { Field, SelectField } from "@/components/auth/form-bits";
import { formatDate, PageHeader } from "@/components/dashboard-bits";
import { initials } from "@/components/app-shell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useUser } from "@/components/user-provider";
import { ApiError, patch } from "@/lib/api";
import { CITIES, DEFAULT_CITY } from "@/lib/cities";
import { ROLE_LABEL } from "@/lib/roles";
import type { User } from "@/lib/types";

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

function ProfileEditor({ user, setUser }: { user: User; setUser: (u: User) => void }) {
  const [form, setForm] = useState({
    full_name: user.full_name,
    phone: user.phone ?? "",
    city: user.city ?? DEFAULT_CITY,
    area: user.area ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.full_name.trim().length < 2) {
      setErrors({ full_name: "Enter your full name" });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const updated = await patch<User>("/auth/me", {
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        city: form.city,
        area: form.area.trim() || null,
      });
      setUser(updated);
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

  const dirty =
    form.full_name !== user.full_name ||
    form.phone !== (user.phone ?? "") ||
    form.city !== (user.city ?? DEFAULT_CITY) ||
    form.area !== (user.area ?? "");

  return (
    <>
      <PageHeader eyebrow="Account" title="Your profile" description="Keep your details up to date." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit items-center gap-3 p-6 text-center">
          <Avatar className="size-20">
            <AvatarFallback className="bg-secondary text-2xl font-bold text-secondary-foreground">
              {initials(user.full_name)}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-lg font-bold">{user.full_name}</p>
            <Badge variant="secondary" className="mt-1.5">
              <ShieldCheck aria-hidden="true" /> {ROLE_LABEL[user.role]}
            </Badge>
          </div>
          <dl className="mt-2 grid w-full gap-2 text-left text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Mail className="size-4 shrink-0" aria-hidden="true" />
              <dt className="sr-only">Email</dt>
              <dd className="truncate">{user.email}</dd>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
              <dt className="sr-only">Member since</dt>
              <dd>Joined {formatDate(user.created_at)}</dd>
            </div>
          </dl>
        </Card>

        <Card className="p-6">
          <form onSubmit={onSubmit} noValidate className="grid gap-5">
            <Field
              label="Full name"
              autoComplete="name"
              value={form.full_name}
              onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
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
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              error={errors.phone}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                label="City"
                autoComplete="address-level2"
                options={CITIES}
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                error={errors.city}
                required
              />
              <Field
                label="Area"
                autoComplete="address-level3"
                optional
                placeholder="e.g. Satellite"
                value={form.area}
                onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                error={errors.area}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={saving || !dirty}>
                {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
