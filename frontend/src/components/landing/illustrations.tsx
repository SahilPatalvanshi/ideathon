/**
 * Small colourful illustrations for the landing page (spec 015 US1). Flat shapes in the AasPass
 * palette, decorative only (aria-hidden); every one is drawn on a 48-unit grid.
 */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function Svg({ children, ...props }: P) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

export function IllShops(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#ffe7d8" />
      <path d="M10 20h28v17a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V20Z" fill="#fff" stroke="#e2561a" strokeWidth="2" />
      <path d="M9 14 12 9h24l3 5v3a4 4 0 0 1-7.5 2 4 4 0 0 1-7.5 0 4 4 0 0 1-7.5 0A4 4 0 0 1 9 17v-3Z" fill="#e2561a" />
      <path d="M16.5 9 15 17m9-8v10m7.5-10L33 17" stroke="#fff" strokeWidth="1.6" />
      <rect x="20" y="28" width="8" height="12" rx="1.5" fill="#7c3aed" />
      <rect x="13" y="25" width="5" height="5" rx="1" fill="#ffd36b" />
      <rect x="30" y="25" width="5" height="5" rx="1" fill="#ffd36b" />
    </Svg>
  );
}

export function IllItems(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#efe7ff" />
      <path d="M12 18h24l-2 20a3 3 0 0 1-3 2.7H17a3 3 0 0 1-3-2.7L12 18Z" fill="#7c3aed" />
      <path d="M18 18v-3a6 6 0 0 1 12 0v3" stroke="#3b1f73" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="18" cy="23" r="1.8" fill="#fff" />
      <circle cx="30" cy="23" r="1.8" fill="#fff" />
      <path d="m30 30 6-6 4 4-6 6h-4v-4Z" fill="#ffd36b" stroke="#e08a0f" strokeWidth="1.4" />
    </Svg>
  );
}

export function IllOffers(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#dcf7f4" />
      <path d="M9 24 24 9h13a2 2 0 0 1 2 2v13L24 39a2 2 0 0 1-2.8 0L9 26.8a2 2 0 0 1 0-2.8Z" fill="#0f9d94" />
      <circle cx="32.5" cy="15.5" r="2.6" fill="#fff" />
      <path d="m19 29 10-10" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="19.5" cy="21.5" r="2.2" stroke="#fff" strokeWidth="2" />
      <circle cx="27.5" cy="29.5" r="2.2" stroke="#fff" strokeWidth="2" />
    </Svg>
  );
}

export function IllAreas(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#fff2cc" />
      <path d="m7 15 10-4 14 4 10-4v23l-10 4-14-4-10 4V15Z" fill="#fff" stroke="#e08a0f" strokeWidth="2" strokeLinejoin="round" />
      <path d="M17 11v23m14-19v23" stroke="#e08a0f" strokeWidth="2" />
      <path d="M24 33c-4.5-5.2-7-8.5-7-11.6a7 7 0 0 1 14 0c0 3.1-2.5 6.4-7 11.6Z" fill="#e2561a" />
      <circle cx="24" cy="21.5" r="2.6" fill="#fff" />
    </Svg>
  );
}

export function IllScattered(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#ffe7d8" />
      <rect x="8" y="10" width="14" height="12" rx="3" fill="#7c3aed" transform="rotate(-10 15 16)" />
      <rect x="26" y="8" width="14" height="12" rx="3" fill="#0f9d94" transform="rotate(8 33 14)" />
      <rect x="10" y="27" width="14" height="12" rx="3" fill="#e08a0f" transform="rotate(6 17 33)" />
      <rect x="27" y="26" width="13" height="13" rx="6.5" fill="#d63a78" />
      <path d="M30 32.5h7m-3.5-3.5v7" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function IllExpired(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#fde4ec" />
      <rect x="9" y="12" width="30" height="27" rx="4" fill="#fff" stroke="#d63a78" strokeWidth="2" />
      <path d="M9 19h30" stroke="#d63a78" strokeWidth="2" />
      <path d="M16 9v6m16-6v6" stroke="#3b1f73" strokeWidth="2.4" strokeLinecap="round" />
      <path d="m19 25 10 10m0-10L19 35" stroke="#d63a78" strokeWidth="2.6" strokeLinecap="round" />
    </Svg>
  );
}

export function IllHidden(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#efe7ff" />
      <circle cx="21" cy="21" r="10" fill="#fff" stroke="#7c3aed" strokeWidth="2.6" />
      <path d="m28.5 28.5 8 8" stroke="#7c3aed" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M21 26c-2.8-3.2-4.3-5.2-4.3-7.1a4.3 4.3 0 0 1 8.6 0c0 1.9-1.5 3.9-4.3 7.1Z" fill="#e2561a" />
      <text x="21" y="20.6" textAnchor="middle" fontSize="5" fontWeight="800" fill="#fff">?</text>
    </Svg>
  );
}

export function IllSearch(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#ffe7d8" />
      <rect x="7" y="15" width="34" height="13" rx="6.5" fill="#fff" stroke="#e2561a" strokeWidth="2" />
      <text x="13" y="24.5" fontSize="7" fontWeight="700" fill="#3b1f73">जूते</text>
      <circle cx="34.5" cy="21.5" r="4" fill="#e2561a" />
      <path d="M33 21.5h3m-1.2-1.4 1.4 1.4-1.4 1.4" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="10" y="31" width="10" height="6" rx="3" fill="#7c3aed" />
      <rect x="22" y="31" width="9" height="6" rx="3" fill="#0f9d94" />
      <rect x="33" y="31" width="6" height="6" rx="3" fill="#e08a0f" />
    </Svg>
  );
}

export function IllDeal(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#dcf7f4" />
      <rect x="8" y="16" width="32" height="22" rx="4" fill="#0f9d94" />
      <rect x="10" y="12" width="28" height="7" rx="2" fill="#2dd4bf" />
      <path d="M24 12v26" stroke="#fff" strokeWidth="2.4" />
      <path d="M24 12c-3-6-10-5-8-1 1 2 5 2 8 1Zm0 0c3-6 10-5 8-1-1 2-5 2-8 1Z" fill="#ffd36b" />
      <rect x="13" y="25" width="22" height="8" rx="4" fill="#fff" />
      <text x="24" y="31.2" textAnchor="middle" fontSize="6.2" fontWeight="800" fill="#c8420c">20% OFF</text>
    </Svg>
  );
}

export function IllWalk(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#fff2cc" />
      <path d="M8 36c8-2 10-10 18-12s10-8 14-10" stroke="#e08a0f" strokeWidth="2.4" strokeDasharray="3 3" strokeLinecap="round" />
      <circle cx="10" cy="35" r="3.2" fill="#3b82f6" stroke="#fff" strokeWidth="1.6" />
      <path d="M38 22c-4-4.6-6.2-7.6-6.2-10.4a6.2 6.2 0 0 1 12.4 0c0 2.8-2.2 5.8-6.2 10.4Z" fill="#e2561a" />
      <circle cx="38" cy="11.8" r="2.3" fill="#fff" />
    </Svg>
  );
}

export function IllReels(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#fde4ec" />
      <rect x="14" y="6" width="20" height="36" rx="5" fill="#d63a78" />
      <rect x="16" y="9" width="16" height="28" rx="3" fill="#ffb3cf" />
      <path d="m22 18 7 4.5-7 4.5v-9Z" fill="#fff" />
      <path d="M36 14c3 0 5 2 5 5m-5-1c1 0 1.6.6 1.6 1.6" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 30c-1.8-1.6-3-2.8-3-4a2 2 0 0 1 3-1.7A2 2 0 0 1 11 26c0 1.2-1.2 2.4-3 4Z" fill="#e2561a" />
    </Svg>
  );
}

export function IllChart(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#efe7ff" />
      <rect x="10" y="26" width="6" height="12" rx="2" fill="#e2561a" />
      <rect x="19" y="18" width="6" height="20" rx="2" fill="#7c3aed" />
      <rect x="28" y="22" width="6" height="16" rx="2" fill="#0f9d94" />
      <path d="m10 17 9-6 9 4 9-6" stroke="#e08a0f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="37" cy="9" r="2.4" fill="#e08a0f" />
    </Svg>
  );
}
