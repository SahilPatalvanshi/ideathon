import { View } from "react-native";
import { priceLabel } from "@/lib/format";
import type { ReelOptions } from "@/lib/types";
import { Chip, Skeleton, Txt } from "./ui";

export const MAX_REEL_PRODUCTS = 5;

/** Pick the live offer and up to five products a reel shows. */
export function ReelAttachments({
  options,
  offerId,
  productIds,
  onOffer,
  onProducts,
}: {
  options: ReelOptions | null;
  offerId: number | null;
  productIds: number[];
  onOffer: (id: number | null) => void;
  onProducts: (ids: number[]) => void;
}) {
  if (!options) return <Skeleton height={100} />;
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 8 }}>
        <Txt size={14} weight="600">
          Live offer <Txt size={14} muted>(optional)</Txt>
        </Txt>
        {options.offers.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip label="None" on={offerId === null} onPress={() => onOffer(null)} />
            {options.offers.map((o) => (
              <Chip key={o.id} label={`${o.headline} · ${o.title}`} on={offerId === o.id} onPress={() => onOffer(o.id)} />
            ))}
          </View>
        ) : (
          <Txt size={13} muted>No live offers right now. Post one to attach it.</Txt>
        )}
      </View>
      <View style={{ gap: 8 }}>
        <Txt size={14} weight="600">
          Products <Txt size={14} muted>(up to {MAX_REEL_PRODUCTS})</Txt>
        </Txt>
        {options.products.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {options.products.map((p) => {
              const on = productIds.includes(p.id);
              return (
                <Chip
                  key={p.id}
                  label={`${p.name} · ${priceLabel(p)}`}
                  on={on}
                  dim={!on && productIds.length >= MAX_REEL_PRODUCTS}
                  onPress={() => {
                    if (on) onProducts(productIds.filter((x) => x !== p.id));
                    else if (productIds.length < MAX_REEL_PRODUCTS) onProducts([...productIds, p.id]);
                  }}
                />
              );
            })}
          </View>
        ) : (
          <Txt size={13} muted>Your catalog is empty.</Txt>
        )}
      </View>
    </View>
  );
}
