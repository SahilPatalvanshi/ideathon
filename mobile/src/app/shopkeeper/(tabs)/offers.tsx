import { router, useFocusEffect } from "expo-router";
import { TicketPercent } from "lucide-react-native";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { OfferTypeIcon } from "@/components/brand";
import { Fab, ListRow, OfferStatusBadge } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { Card, Chip, EmptyState, ErrorState, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { endsLabel, formatCount, formatDay } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { Offer, OfferStatus } from "@/lib/types";

const FILTERS: { value: OfferStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "scheduled", label: "Scheduled" },
  { value: "ended", label: "Ended" },
];

export default function ShopkeeperOffers() {
  const { colors } = useTheme();
  const { data, error, loading, reload } = useApi<Offer[]>("/shopkeeper/offers");
  const [filter, setFilter] = useState<OfferStatus | "all">("all");
  useFocusEffect(useCallback(() => reload(), [reload]));

  const shown = (data ?? []).filter((o) => filter === "all" || o.status === filter);
  const noShop = error?.status === 404 || error?.status === 400;

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={loading && Boolean(data)} onRefresh={reload}>
        <PageHeader eyebrow="Offers" title="Your offers" description="Deals customers nearby see on the map, in search and in reels." />
        {noShop ? (
          <EmptyState icon={TicketPercent} title="Set up your shop first" description="Offers belong to a shop. Set it up from the Dashboard." />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !data ? (
          <View style={{ gap: 10 }}>
            <Skeleton height={64} />
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {FILTERS.map((f) => (
                <Chip
                  key={f.value}
                  label={f.label}
                  on={filter === f.value}
                  onPress={() => setFilter(f.value)}
                  count={f.value === "all" ? data.length : data.filter((o) => o.status === f.value).length}
                />
              ))}
            </View>
            {shown.length === 0 ? (
              <EmptyState icon={TicketPercent} title="No offers here" description="Tap New offer to post one. It takes a minute." />
            ) : (
              <Card padded={false} style={{ overflow: "hidden", marginBottom: 70 }}>
                {shown.map((o, i) => (
                  <ListRow
                    key={o.id}
                    left={
                      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.hotSoft, alignItems: "center", justifyContent: "center" }}>
                        <OfferTypeIcon name={o.type_icon} size={18} color={colors.brand} />
                      </View>
                    }
                    title={o.title}
                    subtitle={`${o.headline} · ${o.status === "scheduled" ? `Starts ${formatDay(o.start_date)}` : endsLabel(o.end_date)} · ${formatCount(o.views ?? 0)} views`}
                    right={<OfferStatusBadge status={o.status} />}
                    onPress={() => router.push(`/shopkeeper/offer/${o.id}`)}
                    last={i === shown.length - 1}
                  />
                ))}
              </Card>
            )}
            <Txt size={12} muted center>
              Pull down to refresh.
            </Txt>
          </View>
        )}
      </Screen>
      {!noShop ? <Fab label="New offer" onPress={() => router.push("/shopkeeper/offer/new")} /> : null}
    </View>
  );
}
