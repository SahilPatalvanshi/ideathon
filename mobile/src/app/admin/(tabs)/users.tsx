import { Search, UserCheck, UserX, Users } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { UserAvatar } from "@/components/brand";
import { confirmAction } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Chip, EmptyState, ErrorState, Field, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi, useDebounced } from "@/hooks/use-api";
import { patch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { asApiError } from "@/lib/forms";
import { useTheme } from "@/lib/theme";
import type { Role, User, UserPage } from "@/lib/types";

const ROLES: { value: Role | "all"; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "customer", label: "Customers" },
  { value: "shopkeeper", label: "Shopkeepers" },
  { value: "admin", label: "Admins" },
];

export default function AdminUsers() {
  const { colors } = useTheme();
  const toast = useToast();
  const me = useAuth().user;
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<Role | "all">("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounced(query.trim(), 350);
  const params = new URLSearchParams({ page: String(page), page_size: "20" });
  if (q) params.set("q", q);
  if (role !== "all") params.set("role", role);
  const { data, error, loading, reload, setData } = useApi<UserPage>(`/admin/users?${params.toString()}`);

  async function update(user: User, change: { is_active?: boolean; role?: Role }) {
    if (change.is_active === false && !(await confirmAction(`Deactivate ${user.full_name}?`, "They are logged out and can't log in until you turn them back on.", "Deactivate"))) return;
    setBusy(true);
    try {
      const updated = await patch<User>(`/admin/users/${user.id}`, change);
      setData((prev) => (prev ? { ...prev, items: prev.items.map((u) => (u.id === updated.id ? updated : u)) } : prev));
      setOpen(updated);
      toast.success("User updated");
    } catch (err) {
      toast.error(asApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <Screen refreshing={loading && Boolean(data)} onRefresh={reload}>
      <PageHeader eyebrow="Admin" title="Users" description={data ? `${data.total} accounts` : undefined} />
      <View style={{ gap: 14 }}>
        <Field
          label="Search"
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setPage(1);
          }}
          placeholder="Name, email or area"
          autoCapitalize="none"
          right={<Search size={16} color={colors.mutedForeground} />}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {ROLES.map((r) => (
            <Chip
              key={r.value}
              label={r.label}
              on={role === r.value}
              onPress={() => {
                setRole(r.value);
                setPage(1);
              }}
            />
          ))}
        </View>
        {error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !data ? (
          <Skeleton height={300} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={Users} title="No users found" description="Try another search or filter." />
        ) : (
          <Card padded={false} style={{ overflow: "hidden" }}>
            {data.items.map((u, i) => (
              <Button
                key={u.id}
                variant="ghost"
                onPress={() => setOpen(u)}
                accessibilityLabel={u.full_name}
                style={{
                  justifyContent: "flex-start",
                  borderRadius: 0,
                  paddingVertical: 10,
                  borderBottomWidth: i === data.items.length - 1 ? 0 : 1,
                  borderBottomColor: colors.border,
                }}
              >
                <UserAvatar name={u.full_name} photoUrl={u.photo_url} size={36} />
                <View style={{ flex: 1 }}>
                  <Txt weight="600" numberOfLines={1}>{u.full_name}</Txt>
                  <Txt size={12} muted numberOfLines={1}>{u.email}</Txt>
                </View>
                {!u.is_active ? <Badge label="Off" color={colors.destructive} background={colors.destructiveSoft} /> : <Badge label={u.role} />}
              </Button>
            ))}
          </Card>
        )}
        {data && pages > 1 ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 }}>
            <Button title="Previous" variant="outline" size="sm" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
            <Txt size={13} muted>Page {page} of {pages}</Txt>
            <Button title="Next" variant="outline" size="sm" disabled={page >= pages} onPress={() => setPage((p) => p + 1)} />
          </View>
        ) : null}
      </View>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open?.full_name ?? ""} description={open?.email}>
        {open ? (
          <View style={{ gap: 14 }}>
            <Txt size={13} muted>
              {[open.phone, open.area, open.city].filter(Boolean).join(" · ") || "No contact details"} · joined {formatDate(open.created_at)}
            </Txt>
            <Txt size={14} weight="600">Role</Txt>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {(["customer", "shopkeeper", "admin"] as Role[]).map((r) => (
                <Chip key={r} label={r} on={open.role === r} onPress={() => open.role !== r && open.id !== me?.id && void update(open, { role: r })} dim={open.id === me?.id} />
              ))}
            </View>
            {open.id === me?.id ? (
              <Txt size={12} muted>You can&apos;t change your own account.</Txt>
            ) : open.is_active ? (
              <Button title="Deactivate account" icon={UserX} variant="outline" loading={busy} onPress={() => void update(open, { is_active: false })} />
            ) : (
              <Button title="Activate account" icon={UserCheck} loading={busy} onPress={() => void update(open, { is_active: true })} />
            )}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
