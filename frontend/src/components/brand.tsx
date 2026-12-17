import Link from "next/link";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-700 text-white shadow-sm shadow-orange-700/30",
        className,
      )}
      aria-hidden="true"
    >
      <MapPin className="size-5" strokeWidth={2.5} />
      <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-background bg-blue-600" />
    </span>
  );
}

export function Brand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 rounded-lg font-bold tracking-tight focus-visible:outline-2", className)}
      aria-label="ShopNear home"
    >
      <BrandMark />
      <span className="text-lg">
        Shop<span className="text-brand">Near</span>
      </span>
    </Link>
  );
}
