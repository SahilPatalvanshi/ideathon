import Link from "next/link";
import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * The AasPass mark: a white "A" standing like a shop's roof on a tile of the theme colour, lit up inside, with
 * a dot at the door. scripts/generate-icons.mjs draws the same shapes for the app icons.
 */
export function BrandMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("size-9 shrink-0", className)}>
      <defs>
        <linearGradient id={`${id}tile`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--mark-tile-from)" />
          <stop offset="1" stopColor="var(--mark-tile-to)" />
        </linearGradient>
        <linearGradient id={`${id}glow`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--mark-glow-from)" />
          <stop offset="1" stopColor="var(--mark-glow-to)" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="26" fill={`url(#${id}tile)`} />
      <g transform="translate(17 15) scale(.66)">
        <path d="M50 11.8 91.9 88.3V96.3H8.1V88.3Z" fill={`url(#${id}glow)`} />
        <path d="M8.1 88.3 50 11.8 91.9 88.3" fill="none" stroke="#fff" strokeWidth="16.1" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="50" cy="73" r="13" fill="#fff" />
      </g>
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
