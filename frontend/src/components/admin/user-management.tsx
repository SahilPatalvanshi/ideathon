"use client";

import { ChevronLeft, ChevronRight, Loader2, MoreHorizontal, Search, UserPlus, Users } from "lucide-react";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { toast } from "sonner";
import { RoleBadge } from "@/components/admin/role-badge";
import { initials } from "@/components/app-shell";
import { Field, FormAlert, PasswordField } from "@/components/auth/form-bits";
import { EmptyState, ErrorState, formatDate, PageHeader } from "@/components/dashboard-bits";
import { useUser } from "@/components/user-provider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/hooks/use-api";
import { ApiError, patch, post } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/roles";
import type { Role, User, UserPage } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILTERS: { value: Role | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "customer", label: "Customers" },
  { value: "shopkeeper", label: "Shopkeepers" },
  { value: "admin", label: "Admins" },
];

const PAGE_SIZE = 10;

function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

function UserActions({ user, isSelf, onChange }: { user: User; isSelf: boolean; onChange: (u: User) => void }) {
  const [busy, setBusy] = useState(false);

  async function update(body: Partial<Pick<User, "is_active" | "role">>, success: string) {
    setBusy(true);
    try {
      onChange(await patch<User>(`/admin/users/${user.id}`, body));
      toast.success(success);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't update this user");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-3">
      <label className="flex items-center gap-2 text-sm">
        <Switch
          checked={user.is_active}
          disabled={isSelf || busy}
          onCheckedChange={(checked) =>
            void update({ is_active: checked }, `${user.full_name} ${checked ? "activated" : "deactivated"}`)
          }
          aria-label={`${user.is_active ? "Deactivate" : "Activate"} ${user.full_name}`}
        />
        <span className={cn("w-16 font-medium", user.is_active ? "text-success" : "text-muted-foreground")}>
          {user.is_active ? "Active" : "Inactive"}
        </span>
      </label>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon" disabled={isSelf || busy} aria-label={`Change role of ${user.full_name}`} />}
        >
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <MoreHorizontal aria-hidden="true" />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Change role</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={user.role}
              onValueChange={(value) => {
                const role = value as Role;
                if (role !== user.role) void update({ role }, `${user.full_name} is now ${ROLE_LABEL[role]}`);
              }}
            >
              {(["customer", "shopkeeper", "admin"] as Role[]).map((role) => (
                <DropdownMenuRadioItem key={role} value={role} className="min-h-10">
                  {ROLE_LABEL[role]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function NewAdminDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void }) {
  const empty = { full_name: "", email: "", phone: "", password: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  // Clear the form whenever the dialog closes, so it opens empty next time.
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setForm(empty);
      setErrors({});
      setFormError(null);
    }
    onOpenChange(next);
  };

  useEffect(() => {
    if (formError) alertRef.current?.focus();
  }, [formError]);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await post<User>("/admin/users", {
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        password: form.password,
      });
      toast.success(`${form.full_name.trim()} can now log in as admin`);
      handleOpenChange(false);
      onCreated();
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError(0, "Couldn't create the admin");
      setErrors(apiError.fieldErrors);
      setFormError(apiError.message);
    } finally {
      setSaving(false);
    }
  }

  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add an admin</DialogTitle>
          <DialogDescription>Admins can see every account and change roles. Only add people you trust.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          {formError && <FormAlert ref={alertRef} message={formError} />}
          <Field label="Full name" autoComplete="off" value={form.full_name} onChange={set("full_name")} error={errors.full_name} required />
          <Field label="Email" type="email" autoComplete="off" value={form.email} onChange={set("email")} error={errors.email} required />
          <Field label="Phone" type="tel" optional value={form.phone} onChange={set("phone")} error={errors.phone} />
          <PasswordField
            label="Temporary password"
            autoComplete="new-password"
            value={form.password}
            onChange={set("password")}
            error={errors.password}
            hint="At least 8 characters with a letter and a number. Share it privately."
            required
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <UserPlus aria-hidden="true" />}
              {saving ? "Creating…" : "Create admin"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function UserManagement() {
  const { user: me } = useUser();
  const [filter, setFilter] = useState<Role | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const debouncedQuery = useDebounced(query.trim());
  // Go back to page 1 whenever the filter or search changes.
  const [pageFor, setPageFor] = useState(`${filter}|${debouncedQuery}`);
  if (pageFor !== `${filter}|${debouncedQuery}`) {
    setPageFor(`${filter}|${debouncedQuery}`);
    setPage(1);
  }

  const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
  if (filter !== "all") params.set("role", filter);
  if (debouncedQuery) params.set("q", debouncedQuery);

  const { data, setData, error, loading, reload } = useApi<UserPage>(`/admin/users?${params}`);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  const replaceUser = (updated: User) =>
    setData((prev) => (prev ? { ...prev, items: prev.items.map((u) => (u.id === updated.id ? updated : u)) } : prev));

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Users"
        description="Activate or deactivate accounts and change roles. Changes sign the user out everywhere."
        actions={
          <Button onClick={() => setDialogOpen(true)}>
            <UserPlus aria-hidden="true" /> New admin
          </Button>
        }
      />

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-1 overflow-x-auto rounded-xl bg-muted p-1" role="group" aria-label="Filter by role">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "min-h-9 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  filter === f.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email or area"
              aria-label="Search users"
              className="h-10 rounded-xl pl-9"
            />
          </div>
        </div>

        {error ? (
          <div className="p-4">
            <ErrorState message={error.message} onRetry={reload} />
          </div>
        ) : loading && !data ? (
          <div className="grid gap-3 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={Users} title="No users found" description="Try another role filter or search term." />
          </div>
        ) : (
          data && (
            <div className={cn("transition-opacity", loading && "opacity-60")} aria-busy={loading}>
              {/* Table on larger screens */}
              <table className="hidden w-full text-sm md:table">
                <caption className="sr-only">Users</caption>
                <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">User</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Role</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Area</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Joined</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.items.map((u) => (
                    <tr key={u.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-9">
                            <AvatarFallback className="bg-muted text-xs font-semibold">{initials(u.full_name)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              {u.full_name}
                              {u.id === me?.id && <Badge variant="outline" className="ml-2">You</Badge>}
                            </p>
                            <p className="truncate text-muted-foreground">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                      <td className="px-4 py-3 text-muted-foreground">{u.area ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(u.created_at)}</td>
                      <td className="px-4 py-3">
                        <UserActions user={u} isSelf={u.id === me?.id} onChange={replaceUser} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Cards on phones */}
              <ul className="divide-y md:hidden">
                {data.items.map((u) => (
                  <li key={u.id} className="grid gap-3 p-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="size-10">
                        <AvatarFallback className="bg-muted text-xs font-semibold">{initials(u.full_name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{u.full_name}</p>
                        <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                      </div>
                      <RoleBadge role={u.role} />
                    </div>
                    <UserActions user={u} isSelf={u.id === me?.id} onChange={replaceUser} />
                  </li>
                ))}
              </ul>
            </div>
          )
        )}

        {data && data.total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm">
            <p className="text-muted-foreground" aria-live="polite">
              {data.total} {data.total === 1 ? "user" : "users"} · page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button variant="outline" size="icon" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <NewAdminDialog open={dialogOpen} onOpenChange={setDialogOpen} onCreated={reload} />
    </>
  );
}
