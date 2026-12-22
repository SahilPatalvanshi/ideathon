import { router, useFocusEffect } from "expo-router";
import { Clapperboard, Eye, Heart, MessageCircle, Plus, Store, TicketPercent, Users } from "lucide-react-native";
import { SavedIcon } from "@/components/saved-icon";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { ShopLogo } from "@/components/brand";
import { Bars, DayChart, ListRow, OfferStatusBadge, StatTile, TileGrid } from "@/components/merchant";
import { Rating } from "@/components/rating";
import { Screen } from "@/components/screen";
import { Button, Card, Chip, EmptyState, ErrorState, PageHeader, SectionTitle, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { useUser } from "@/lib/auth";
import { formatCount } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { ShopInsights, MerchantDashboard } from "@/lib/types";

const PERIODS = [7, 30, 90] as const;

export default function MerchantHome() {
  const user = useUser();
  const { colors } = useTheme();
  const dash = useApi<MerchantDashboard>("/merchant/dashboard");
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const hasShop = Boolean(dash.data?.shop);
  const insights = useApi<ShopInsights>(hasShop ? `/merchant/insights?days=${days}` : null);

  const refresh = () => {
    dash.reload();
    insights.reload();
  };
  const reloadDash = dash.reload;
  useFocusEffect(useCallback(() => reloadDash(), [reloadDash]));

  if (dash.error && !dash.data) {
    return (
      <Screen>
        <ErrorState message={dash.error.message} onRetry={dash.reload} />
      </Screen>
    );
  }

  const d = dash.data;
  const first = user.full_name.split(" ")[0];

  return (
    <Screen refreshing={dash.loading && Boolean(d)} onRefresh={refresh}>
      <PageHeader eyebrow="Merchant dashboard" title={`Namaste, ${first}`} description="How your shop is doing on AasPass." />

      {!d ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={90} />
          <Skeleton height={200} />
        </View>
      ) : !d.shop ? (
        <EmptyState
          icon={Store}
          title="Set up your shop first"
          description="Add your shop's name, category and location. Then you can post offers, products and reels."
          action={<Button title="Set up my shop" icon={Plus} onPress={() => router.push("/merchant/setup")} />}
        />
      ) : (
        <View style={{ gap: 24 }}>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <ShopLogo logoUrl={d.shop.logo_url} icon={d.shop.category?.icon} size={52} />
            <View style={{ flex: 1 }}>
              <Txt heading size={18} weight="700" numberOfLines={1}>
                {d.shop.name}
              </Txt>
              <Txt size={13} muted numberOfLines={1}>
                {[d.shop.category?.name, d.shop.area].filter(Boolean).join(" · ")}
              </Txt>
              <Rating value={d.rating} count={d.rating_count} />
            </View>
            <Button title="View" variant="outline" size="sm" onPress={() => router.navigate("/merchant/shop")} />
          </Card>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="New offer" icon={TicketPercent} style={{ flex: 1 }} onPress={() => router.push("/merchant/offer/new")} />
            <Button title="Post reel" icon={Clapperboard} variant="secondary" style={{ flex: 1 }} onPress={() => router.push("/merchant/reel/new")} />
          </View>

          <View>
            <SectionTitle title="At a glance" />
            <TileGrid>
              <StatTile label="Live offers" value={d.totals.active_offers} icon={TicketPercent} />
              <StatTile label="Offer views" value={d.totals.offer_views} icon={Eye} />
              <StatTile label="People who viewed" value={d.totals.offer_viewers} icon={Users} />
              <StatTile label="Reels" value={d.totals.reels} icon={Clapperboard} />
              <StatTile label="Reel views" value={d.totals.views} icon={Eye} />
              <StatTile label="Likes" value={d.totals.likes} icon={Heart} />
              <StatTile label="Comments" value={d.totals.reel_comments} icon={MessageCircle} />
              <StatTile label="Shop saves" value={d.totals.shop_saves} icon={SavedIcon} />
            </TileGrid>
          </View>

          <View>
            <SectionTitle title="Insights" />
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
              {PERIODS.map((p) => (
                <Chip key={p} label={`${p} days`} on={days === p} onPress={() => setDays(p)} />
              ))}
            </View>
            {insights.error ? (
              <ErrorState message={insights.error.message} onRetry={insights.reload} />
            ) : !insights.data ? (
              <Skeleton height={220} />
            ) : (
              <View style={{ gap: 12 }}>
                <Card style={{ gap: 12 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Txt weight="700">Views per day</Txt>
                    <Txt size={13} muted>
                      {formatCount(insights.data.totals.offer_views + insights.data.totals.reel_views)} total
                    </Txt>
                  </View>
                  <DayChart points={insights.data.daily.map((p) => ({ day: p.day, value: p.offer_views + p.reel_views }))} />
                  <Txt size={12} muted>
                    {formatCount(insights.data.totals.people)} people · {formatCount(insights.data.totals.likes)} likes ·{" "}
                    {formatCount(insights.data.totals.saves)} saves
                  </Txt>
                </Card>
                {insights.data.audience.enough ? (
                  <>
                    <Card style={{ gap: 10 }}>
                      <Txt weight="700">Age group</Txt>
                      <Bars items={insights.data.audience.age} />
                    </Card>
                    <Card style={{ gap: 10 }}>
                      <Txt weight="700">Gender</Txt>
                      <Bars items={insights.data.audience.gender} />
                    </Card>
                    <Card style={{ gap: 10 }}>
                      <Txt weight="700">Top areas</Txt>
                      <Bars items={insights.data.audience.area.slice(0, 6)} />
                    </Card>
                  </>
                ) : (
                  <Card>
                    <Txt size={14} muted>
                      Audience charts show once at least 5 people have viewed your shop in this period.
                    </Txt>
                  </Card>
                )}
              </View>
            )}
          </View>

          <View>
            <SectionTitle
              title="Your offers"
              action={<Button title="See all" variant="ghost" size="sm" onPress={() => router.navigate("/merchant/offers")} />}
            />
            {d.offers.length === 0 ? (
              <EmptyState icon={TicketPercent} title="No offers yet" description="Post your first offer so nearby customers find you." />
            ) : (
              <Card padded={false} style={{ overflow: "hidden" }}>
                {d.offers.slice(0, 5).map((o, i, arr) => (
                  <ListRow
                    key={o.id}
                    title={o.title}
                    subtitle={`${o.headline} · ${formatCount(o.views ?? 0)} views`}
                    right={<OfferStatusBadge status={o.status} />}
                    onPress={() => router.push(`/merchant/offer/${o.id}`)}
                    last={i === arr.length - 1}
                  />
                ))}
              </Card>
            )}
          </View>
          <Txt size={12} muted center style={{ color: colors.mutedForeground }}>
            Pull down to refresh.
          </Txt>
        </View>
      )}
    </Screen>
  );
}
