import { AtSign, CalendarDays, Clock, Info, MapPin, Navigation, Phone, Store, type LucideIcon } from "lucide-react-native";
import { useEffect, type ReactNode } from "react";
import { Linking, View } from "react-native";
import { useApi } from "@/hooks/use-api";
import { post } from "@/lib/api";
import { endsLabel, formatDay } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { OfferDetail } from "@/lib/types";
import { OfferCard } from "./cards";
import { Sheet } from "./sheet";
import { Button, Card, ErrorState, Skeleton, Txt } from "./ui";

function Row({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <Icon size={16} color={colors.brand} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <Txt size={12} weight="600" muted>
          {label}
        </Txt>
        {typeof children === "string" ? <Txt size={14}>{children}</Txt> : children}
      </View>
    </View>
  );
}

/** Full offer details for customers. Opening it records a view (the server ignores repeats within 10 minutes). */
export function OfferDetailSheet({ offerId, onClose }: { offerId: number | null; onClose: () => void }) {
  const { colors } = useTheme();
  const { data, error } = useApi<OfferDetail>(offerId ? `/customer/offers/${offerId}` : null);

  useEffect(() => {
    if (offerId) post(`/customer/offers/${offerId}/views`).catch(() => {});
  }, [offerId]);

  const offer = data && data.id === offerId ? data : null;

  return (
    <Sheet
      open={offerId !== null}
      onClose={onClose}
      title={offer?.title ?? "Offer"}
      description={offer ? `${offer.shop.name}${offer.shop.area ? ` · ${offer.shop.area}` : ""}` : "Loading…"}
    >
      {error ? (
        <ErrorState message={error.status === 404 ? "This offer has ended." : error.message} />
      ) : !offer ? (
        <>
          <Skeleton height={176} />
          <Skeleton height={160} />
        </>
      ) : (
        <>
          <OfferCard offer={offer} showShop={false} />
          {offer.description ? <Txt size={14}>{offer.description}</Txt> : null}

          <Card style={{ gap: 16 }}>
            <Row icon={CalendarDays} label="Valid">
              {`${formatDay(offer.start_date)} to ${formatDay(offer.end_date)} · ${endsLabel(offer.end_date)}`}
            </Row>
            <Row icon={Store} label="Shop">
              {offer.shop.name}
            </Row>
            <Row icon={MapPin} label="Address">
              {offer.shop.address}
            </Row>
            {offer.shop.opening_hours ? (
              <Row icon={Clock} label="Opening hours">
                {offer.shop.opening_hours}
              </Row>
            ) : null}
            {offer.shop.phone ? (
              <Row icon={Phone} label="Phone">
                <Txt
                  size={14}
                  weight="600"
                  color={colors.primary}
                  accessibilityRole="link"
                  onPress={() => Linking.openURL(`tel:${offer.shop.phone}`)}
                >
                  {offer.shop.phone}
                </Txt>
              </Row>
            ) : null}
            {offer.shop.instagram_handle ? (
              <Row icon={AtSign} label="Instagram">
                {`@${offer.shop.instagram_handle}`}
              </Row>
            ) : null}
          </Card>

          {offer.shop.google_maps_url ? (
            <Button
              title="Open in Google Maps"
              icon={Navigation}
              variant="map"
              size="lg"
              onPress={() => Linking.openURL(offer.shop.google_maps_url!)}
            />
          ) : null}

          <View style={{ flexDirection: "row", gap: 8, backgroundColor: colors.muted, borderRadius: 12, padding: 12 }}>
            <Info size={14} color={colors.mutedForeground} style={{ marginTop: 2 }} />
            <Txt size={12} muted style={{ flex: 1 }}>
              When you open an offer, the shop can see your name and area, and AasPass can see your account details.
            </Txt>
          </View>
        </>
      )}
    </Sheet>
  );
}
