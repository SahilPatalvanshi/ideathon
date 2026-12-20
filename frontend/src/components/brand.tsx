import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * The AasPass mark from the reference design: a pin inside an orange (day) or violet (night)
 * coin, with a small notification dot. `onBand` keeps the ring readable on the purple header.
 */
export function BrandMark({ className, onBand = false }: { className?: string; onBand?: boolean }) {
  return (
    <svg
      viewBox="0 0 44 44"
      aria-hidden="true"
      className={cn("size-9 shrink-0 drop-shadow-sm", className)}
    >
      <circle cx="22" cy="23" r="19" className="fill-[#e2561a] dark:fill-[#7c4ae8]" />
      <circle cx="22" cy="23" r="19" fill="#fff" fillOpacity=".14" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" />
      <g transform="translate(11 10) scale(.92)">
        <path fill="#fff" d="M12 29C5 20 2 16 2 11a10 10 0 0120 0c0 5-3 9-10 18z" />
        <circle cx="12" cy="11" r="4" className="fill-[#e2561a] dark:fill-[#7c4ae8]" />
      </g>
      <circle
        cx="35"
        cy="8"
        r="5.5"
        fill="#ff3b5c"
        strokeWidth="2.2"
        className={onBand ? "stroke-[#3b1f73] dark:stroke-[#2c1858]" : "stroke-card"}
      />
    </svg>
  );
}

/** AasPass logo. `onBand` is for the purple header band (white text, peach accent). */
export function Brand({ href = "/", className, onBand = false }: { href?: string; className?: string; onBand?: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg font-heading text-xl font-extrabold tracking-tight focus-visible:outline-2",
        className,
      )}
      aria-label="AasPass home"
    >
      <BrandMark onBand={onBand} />
      <span className={cn(onBand ? "text-white" : "text-[#3b1f73] dark:text-[#ff9a5c]")}>
        Aas<span className={onBand ? "text-band-accent" : "text-[#e2561a] dark:text-[#b79cff]"}>Pass</span>
      </span>
    </Link>
  );
}
