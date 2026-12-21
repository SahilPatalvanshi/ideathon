import { Clapperboard, Eye, Store, TicketPercent, UserCheck, UserPlus, Users, UserX } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { UserAvatar } from "@/components/brand";
import { Bars, DayChart, ListRow, StatTile, TileGrid } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { Badge, Card, Chip, ErrorState, PageHeader, SectionTitle, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { formatCount, timeAgo } from "@/lib/format";
import type { AdminStats, PlatformInsights } from "@/lib/types";

const PERIODS = [7, 30, 90] as const;

export default function AdminOverview() {
  const stats = useApi<AdminStats>("/admin/stats");
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const insights = useApi<PlatformInsights>(`/admin/insights?days=${days}`);
  const s = stats.data;

  return (
    <Screen
      refreshing={stats.loading && Boolean(s)}
      onRefresh={() => {
        stats.reload();
        insights.reload();
      }}
    >
      <PageHeader eyebrow="Admin" title="Platform overview" description="Users, shops, offers and reels across AasPass." />
      {stats.error && !s ? (
        <ErrorState message={stats.error.message} onRetry={stats.reload} />
      ) : !s ? (
        <Skeleton height={260} />
      ) : (
        <View style={{ gap: 24 }}>
          <TileGrid>
            <StatTile label="Customers" value={s.users_by_role.customer} icon={Users} />
            <StatTile label="Shopkeepers" value={s.users_by_role.shopkeeper} icon={Store} />
            <StatTile label="Shops" value={s.shops} icon={Store} />
            <StatTile label="Live offers" value={s.active_offers} icon={TicketPercent} />
            <StatTile label="Reels" value={s.reels} icon={Clapperboard} />
            <StatTile label="Offer views" value={s.offer_views} icon={Eye} />
            <StatTile label="Active users" value={s.active_users} icon={UserCheck} />
            <StatTile label="Deactivated" value={s.inactive_users} icon={UserX} />
          </TileGrid>

          <View>
            <SectionTitle title="Activity" />
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
              {PERIODS.map((p) => (
                <Chip key={p} label={`${p} days`} on={days === p} onPress={() => setDays(p)} />
              ))}
            </View>
            {insights.error ? (
              <ErrorState message={insights.error.message} onRetry={insights.reload} />
            ) : !insights.data ? (
              <Skeleton height={200} />
            ) : (
              <View style={{ gap: 12 }}>
                <Card style={{ gap: 12 }}>
                  <Txt weight="700">Views per day</Txt>
                  <DayChart points={insights.data.daily.map((p) => ({ day: p.day, value: p.offer_views + p.reel_views }))} />
                  <Txt size={12} muted>
                    {formatCount(insights.data.totals.offer_views)} offer views · {formatCount(insights.data.totals.reel_views)} reel views ·{" "}
                    {formatCount(insights.data.totals.likes)} likes
                  </Txt>
                </Card>
                <Card style={{ gap: 12 }}>
                  <Txt weight="700">Signups per day</Txt>
                  <DayChart points={insights.data.signups.map((p) => ({ day: p.day, value: p.customers + p.shopkeepers }))} />
                </Card>
                <Card style={{ gap: 10 }}>
                  <Txt weight="700">Cities</Txt>
                  <Bars items={insights.data.cities.slice(0, 6)} />
                </Card>
                {insights.data.breakdowns.enough ? (
                  <Card style={{ gap: 10 }}>
                    <Txt weight="700">Age group</Txt>
                    <Bars items={insights.data.breakdowns.age} />
                  </Card>
                ) : null}
              </View>
            )}
          </View>

          <View>
            <SectionTitle title="New sign-ups" action={<Badge label={`${s.signups_last_7_days} in 7 days`} />} />
            <Card padded={false} style={{ overflow: "hidden" }}>
              {s.recent_users.map((u, i, arr) => (
                <ListRow
                  key={u.id}
                  left={<UserAvatar name={u.full_name} photoUrl={u.photo_url} size={36} />}
                  title={u.full_name}
                  subtitle={`${u.role} · ${u.email} · ${timeAgo(u.created_at)}`}
                  right={<UserPlus size={16} color="#999" />}
                  last={i === arr.length - 1}
                />
              ))}
            </Card>
          </View>
        </View>
      )}
    </Screen>
  );
}
