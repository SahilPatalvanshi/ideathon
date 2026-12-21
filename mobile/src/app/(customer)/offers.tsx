import { TicketPercent, X } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { OfferTypeIcon } from "@/components/brand";
import { OfferCard } from "@/components/cards";
import { OfferDetailSheet } from "@/components/offer-detail-sheet";
import { Screen } from "@/components/screen";
import { Button, Chip, EmptyState, ErrorState, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import type { CustomerOfferPage, OfferType, OfferTypeKey } from "@/lib/types";

export default function OffersScreen() {
  const [selected, setSelected] = useState<OfferTypeKey[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const types = useApi<OfferType[]>("/offer-types");
  const query = selected.length ? `?types=${selected.join(",")}` : "";
  const { data, error, loading, reload } = useApi<CustomerOfferPage>(`/customer/offers${query}`);

  const toggle = (key: OfferTypeKey) =>
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  const selectedNames = types.data?.filter((t) => selected.includes(t.key)).map((t) => t.name) ?? [];

  return (
    <Screen refreshing={loading && Boolean(data)} onRefresh={reload}>
      <PageHeader
        eyebrow="Offers"
        title="Live offers around you"
        description="Only offers that are running today. Pick one or more kinds of deal to narrow the list."
      />

      <View style={{ marginHorizontal: -16, marginBottom: 20 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {types.data
            ? types.data.map((t) => {
                const count = data?.counts[t.key] ?? 0;
                const on = selected.includes(t.key);
                return (
                  <Chip
                    key={t.key}
                    label={t.name}
                    on={on}
                    count={count}
                    dim={!on && count === 0}
                    onPress={() => toggle(t.key)}
                    renderIcon={(color) => <OfferTypeIcon name={t.icon} size={16} color={color} />}
                  />
                );
              })
            : Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={40} width={140} radius={999} />)}
        </ScrollView>
        {selected.length > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, marginTop: 8 }}>
            <Txt size={14} muted style={{ flex: 1 }} numberOfLines={2}>
              Showing {data?.items.length ?? "…"} offers: {selectedNames.join(", ")}
            </Txt>
            <Button title="Clear" icon={X} variant="ghost" size="sm" onPress={() => setSelected([])} />
          </View>
        ) : null}
      </View>

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <View style={{ gap: 16 }}>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height={200} />
          ))}
        </View>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title={selected.length ? "No live offers of this kind right now" : "No live offers right now"}
          description={selected.length ? "Try another kind of offer, or clear the filter." : "Shops add new offers every week."}
          action={selected.length ? <Button title="Show all offers" variant="outline" onPress={() => setSelected([])} /> : undefined}
        />
      ) : (
        <View style={{ gap: 14, opacity: loading ? 0.6 : 1 }}>
          {data.items.map((offer) => (
            <OfferCard key={offer.id} offer={offer} onOpen={() => setOpenId(offer.id)} />
          ))}
        </View>
      )}

      <OfferDetailSheet offerId={openId} onClose={() => setOpenId(null)} />
    </Screen>
  );
}
