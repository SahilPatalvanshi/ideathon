import { Eye, Search, TicketPercent, Users } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { ListRow, OfferStatusBadge, StatTile, TileGrid } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { Button, Card, Chip, EmptyState, ErrorState, Field, PageHeader, Skeleton } from "@/components/ui";
import { useApi, useDebounced } from "@/hooks/use-api";
import { endsLabel, formatCount } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { AdminOfferPage } from "@/lib/types";

const SORTS = [
  { value: "views", label: "Most views" },
  { value: "viewers", label: "Most people" },
  { value: "end_date", label: "Ending soon" },
] as const;

export default function AdminOffers() {
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]["value"]>("views");
  const [page, setPage] = useState(1);
  const q = useDebounced(query.trim(), 350);
  const params = new URLSearchParams({ sort, page: String(page), page_size: "20" });
  if (q) params.set("q", q);
  const { data, error, loading, reload } = useApi<AdminOfferPage>(`/admin/offers?${params.toString()}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <Screen refreshing={loading && Boolean(data)} onRefresh={reload}>
      <PageHeader eyebrow="Admin" title="Offers" description="Every shop's offers and how many people saw them." />
      <View style={{ gap: 14 }}>
        {data ? (
          <TileGrid>
            <StatTile label="Views" value={data.totals.views} icon={Eye} />
            <StatTile label="People" value={data.totals.viewers} icon={Users} />
          </TileGrid>
        ) : null}
        <Field
          label="Search"
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setPage(1);
          }}
          placeholder="Offer or shop name"
          right={<Search size={16} color={colors.mutedForeground} />}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {SORTS.map((s) => (
            <Chip key={s.value} label={s.label} on={sort === s.value} onPress={() => setSort(s.value)} />
          ))}
        </View>
        {error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !data ? (
          <Skeleton height={300} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={TicketPercent} title="No offers found" description="Try another search." />
        ) : (
          <Card padded={false} style={{ overflow: "hidden" }}>
            {data.items.map((o, i) => (
              <ListRow
                key={o.id}
                title={o.title}
                subtitle={`${o.shop_name ?? "Shop"} · ${o.headline} · ${endsLabel(o.end_date)} · ${formatCount(o.views ?? 0)} views`}
                right={<OfferStatusBadge status={o.status} />}
                last={i === data.items.length - 1}
              />
            ))}
          </Card>
        )}
        {data && pages > 1 ? (
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 12 }}>
            <Button title="Previous" variant="outline" size="sm" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
            <Button title="Next" variant="outline" size="sm" disabled={page >= pages} onPress={() => setPage((p) => p + 1)} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
