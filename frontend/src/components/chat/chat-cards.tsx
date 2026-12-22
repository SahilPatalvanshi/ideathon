"use client";

import Link from "next/link";
import { Clapperboard, MapPin, TicketPercent } from "lucide-react";
import type { ReactNode } from "react";
import { CategoryIcon } from "@/components/dashboard-bits";
import { SaveItemButton } from "@/components/saved/save-item-button";
import { formatDistance, safeImage } from "@/lib/geo";
import type { ChatCard } from "@/lib/types";
import { cn } from "@/lib/utils";

const HREF: Record<Exclude<ChatCard["kind"], "offer">, (id: number) => string> = {
  item: (id) => `/customer/items/${id}`,
  shop: (id) => `/customer/shops/${id}`,
  reel: (id) => `/customer/reels?reel=${id}`,
};
const PATH: Record<ChatCard["kind"], string> = { item: "items", offer: "offers", shop: "shops", reel: "reels" };

function Picture({ card }: { card: ChatCard }) {
  const img = safeImage(card.image_url);
  return (
    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-secondary text-secondary-foreground">
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" className="size-full object-cover" loading="lazy" />
      ) : card.kind === "offer" ? (
        <TicketPercent className="size-6" aria-hidden="true" />
      ) : card.kind === "reel" ? (
        <Clapperboard className="size-6" aria-hidden="true" />
      ) : (
        <CategoryIcon name={card.icon ?? "store"} className="size-6" />
      )}
    </span>
  );
}

function Card({ card, onOffer, onLeave }: { card: ChatCard; onOffer: (id: number) => void; onLeave: () => void }) {
  const distance = formatDistance(card.distance_m);
  const body: ReactNode = (
    <>
      <Picture card={card} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold leading-snug">{card.title}</span>
        {card.label && <span className="block font-heading text-base font-bold leading-snug text-primary">{card.label}</span>}
        <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{[distance && `${distance} away`, card.detail].filter(Boolean).join(" · ")}</span>
        </span>
        {card.not_mentioned.length > 0 && (
          <span className="mt-1 block text-xs font-medium text-amber-800 dark:text-amber-300">
            Shop doesn&apos;t mention &ldquo;{card.not_mentioned.join(", ")}&rdquo;
          </span>
        )}
      </span>
    </>
  );
  // Room on the right for the save button, which can't sit inside a link or button.
  const style = cn(
    "flex w-full items-center gap-3 rounded-2xl border bg-card p-3 pr-13 text-left transition-colors",
    "hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  );
  return (
    <li className="relative">
      {card.kind === "offer" ? (
        <button type="button" className={style} onClick={() => onOffer(card.id)}>
          {body}
        </button>
      ) : (
        <Link href={HREF[card.kind](card.id)} className={style} onClick={onLeave}>
          {body}
        </Link>
      )}
      <SaveItemButton
        path={`/customer/${PATH[card.kind]}/${card.id}/save`}
        name={card.title}
        initial={card.is_saved}
        className="absolute right-1 top-1 size-11"
      />
    </li>
  );
}

/** What an answer found: products, offers, shops and reels, looked up by our server (spec 014 FR-003). */
export function ChatCards({ cards, onOffer, onLeave }: { cards: ChatCard[]; onOffer: (id: number) => void; onLeave: () => void }) {
  return (
    <ul className="grid grid-cols-1 gap-2">
      {cards.map((card) => (
        <Card key={`${card.kind}-${card.id}`} card={card} onOffer={onOffer} onLeave={onLeave} />
      ))}
    </ul>
  );
}
