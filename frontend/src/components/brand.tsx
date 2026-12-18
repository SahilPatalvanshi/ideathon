import Link from "next/link";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#6d4aff] to-[#2d1287] text-white shadow-sm shadow-indigo-900/30",
        className,
      )}
      aria-hidden="true"
    >
      <MapPin className="size-5" strokeWidth={2.5} />
      <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-white bg-[#ef1c74]" />
    </span>
  );
}

/** ShopNear logo. `onBand` is for the indigo header band (white text, light pink accent). */
export function Brand({ href = "/", className, onBand = false }: { href?: string; className?: string; onBand?: boolean }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 rounded-lg font-heading font-bold tracking-tight focus-visible:outline-2", className)}
      aria-label="ShopNear home"
    >
      <BrandMark className={onBand ? "from-white/25 to-white/10 ring-1 ring-white/30" : undefined} />
      <span className={cn("text-lg", onBand && "text-white")}>
        Shop<span className={onBand ? "text-band-accent" : "text-brand"}>Near</span>
      </span>
    </Link>
  );
}
