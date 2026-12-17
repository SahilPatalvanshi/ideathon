import {
  AtSign,
  Gift,
  IndianRupee,
  Layers,
  type LucideIcon,
  Package,
  PartyPopper,
  Percent,
  Sparkles,
  Tag,
  Ticket,
  TrendingDown,
  Trophy,
  Truck,
  Users,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Icon names come from the backend registry (app/offers/types.py).
const ICONS: Record<string, LucideIcon> = {
  percent: Percent,
  "indian-rupee": IndianRupee,
  gift: Gift,
  package: Package,
  tag: Tag,
  truck: Truck,
  "trending-down": TrendingDown,
  "party-popper": PartyPopper,
  layers: Layers,
  users: Users,
  utensils: Utensils,
  ticket: Ticket,
  "at-sign": AtSign,
  trophy: Trophy,
  sparkles: Sparkles,
};

export function OfferTypeIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Tag;
  return <Icon className={cn("size-4", className)} aria-hidden="true" />;
}
