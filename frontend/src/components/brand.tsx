import Link from "next/link";
import { cn } from "@/lib/utils";

/** The AasPass mark: a pin inside a coin of the theme colour, with a small notification dot. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" className={cn("size-9 shrink-0 drop-shadow-sm", className)}>
      <circle cx="22" cy="23" r="19" className="fill-(--coin)" />
      <circle cx="22" cy="23" r="19" fill="#fff" fillOpacity=".14" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" />
      <g transform="translate(11 10) scale(.92)">
        <path fill="#fff" d="M12 29C5 20 2 16 2 11a10 10 0 0120 0c0 5-3 9-10 18z" />
        <circle cx="12" cy="11" r="4" className="fill-(--coin-eye)" />
      </g>
      <circle cx="35" cy="8" r="5.5" fill="#ff3b5c" strokeWidth="2.2" className="stroke-nav" />
    </svg>
  );
}

/**
 * The आसPASS lettering of the reference design, sized by its text (1em tall). The picture for the
 * current theme comes from globals.css; `onDark` picks the light letters for dark panels.
 */
export function Wordmark({ className, onDark = false }: { className?: string; onDark?: boolean }) {
  return <span role="img" aria-label="आसPASS" className={cn("aas-wordmark", onDark && "aas-wordmark-on-dark", className)} />;
}

/** AasPass logo: the mark and the lettering. */
export function Brand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex shrink-0 items-center gap-2 rounded-lg text-xl focus-visible:outline-2", className)}
      aria-label="AasPass home"
    >
      <BrandMark />
      <Wordmark />
    </Link>
  );
}
