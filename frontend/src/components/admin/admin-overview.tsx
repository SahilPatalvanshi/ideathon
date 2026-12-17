"use client";

import Link from "next/link";
import {
  ArrowRight,
  Eye,
  Clapperboard,
  ShieldCheck,
  ShoppingBag,
  Store,
  TicketPercent,
  TimerOff,
  UserPlus,
  Users,
  UserX,
} from "lucide-react";
import { RoleBadge } from "@/components/admin/role-badge";
import { initials } from "@/components/app-shell";
import {
  ErrorState,
  formatDate,
  PageHeader,
  SectionTitle,
  StatCard,
  StatGridSkeleton,
} from "@/components/dashboard-bits";
import { useUser } from "@/components/user-provider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { AdminStats, Role } from "@/lib/types";

function RoleSplit({ stats }: { stats: AdminStats }) {
  const total = Object.values(stats.users_by_role).reduce((a, b) => a + b, 0);
  const share = (role: Role) => (total ? (stats.users_by_role[role] / total) * 100 : 0);
  const rows: { role: Role; color: string }[] = [
    { role: "customer", color: "bg-blue-600 dark:bg-blue-400" },
    { role: "shopkeeper", color: "bg-orange-600 dark:bg-orange-400" },
    { role: "admin", color: "bg-purple-600 dark:bg-purple-400" },
  ];
  return (
    <Card className="gap-5 p-6">
      <div>
        <p className="text-sm font-medium text-muted-foreground">Users by role</p>
        <p className="mt-1 text-3xl font-bold tabular-nums">{total}</p>
      </div>
      <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label="Share of users by role">
        {rows.map(({ role, color }) => (
          <span key={role} className={color} style={{ width: `${share(role)}%` }} />
        ))}
      </div>
      <ul className="grid gap-3">
        {rows.map(({ role, color }) => (
          <li key={role} className="flex items-center gap-3 text-sm">
            <span className={`size-2.5 rounded-full ${color}`} aria-hidden="true" />
            <RoleBadge role={role} />
            <span className="ml-auto font-semibold tabular-nums">{stats.users_by_role[role]}</span>
            <span className="w-12 text-right text-muted-foreground tabular-nums">
              {Math.round(share(role))}%
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function AdminOverview() {
  const { user } = useUser();
  const { data, error, loading, reload } = useApi<AdminStats>("/admin/stats");

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title={user ? `Hello, ${user.full_name.split(" ")[0]}` : "Overview"}
        description="How the platform is doing today."
        actions={
          <>
            <Button variant="outline" render={<Link href="/admin/offers" />} nativeButton={false}>
              <Eye aria-hidden="true" /> Offer insights
            </Button>
            <Button render={<Link href="/admin/users" />} nativeButton={false}>
              Manage users <ArrowRight aria-hidden="true" />
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading || !data ? (
        <div className="grid grid-cols-1 gap-6">
          <StatGridSkeleton />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Customers" value={data.users_by_role.customer} icon={ShoppingBag} tone="blue" />
            <StatCard label="Shopkeepers" value={data.users_by_role.shopkeeper} icon={Store} tone="orange" />
            <StatCard label="Admins" value={data.users_by_role.admin} icon={ShieldCheck} tone="purple" />
            <StatCard label="New this week" value={data.signups_last_7_days} icon={UserPlus} tone="green" hint="Sign-ups in the last 7 days" />
            <StatCard label="Shops" value={data.shops} icon={Store} tone="stone" />
            <StatCard label="Reels" value={data.reels} icon={Clapperboard} tone="pink" />
            <StatCard label="Active offers" value={data.active_offers} icon={TicketPercent} tone="green" />
            <StatCard label="Expired offers" value={data.expired_offers} icon={TimerOff} tone="stone" hint="Hidden from customers" />
            <StatCard label="Offer views" value={data.offer_views} icon={Eye} tone="blue" hint="Customers opening offers" />
            <StatCard label="People who viewed offers" value={data.offer_viewers} icon={Users} tone="green" />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
            <RoleSplit stats={data} />

            <Card className="gap-0 p-6">
              <SectionTitle
                title="Newest users"
                action={
                  <Button variant="ghost" size="sm" render={<Link href="/admin/users" />} nativeButton={false}>
                    See all <ArrowRight aria-hidden="true" />
                  </Button>
                }
              />
              <ul className="divide-y">
                {data.recent_users.map((u) => (
                  <li key={u.id} className="flex items-center gap-3 py-3">
                    <Avatar className="size-10">
                      <AvatarFallback className="bg-muted text-xs font-semibold">{initials(u.full_name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{u.full_name}</p>
                      <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                    </div>
                    <div className="hidden flex-col items-end gap-1 sm:flex">
                      <RoleBadge role={u.role} />
                      <span className="text-xs text-muted-foreground">{formatDate(u.created_at)}</span>
                    </div>
                  </li>
                ))}
              </ul>
              {data.inactive_users > 0 && (
                <p className="mt-4 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                  <UserX className="size-4" aria-hidden="true" />
                  {data.inactive_users} deactivated {data.inactive_users === 1 ? "account" : "accounts"}
                </p>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
