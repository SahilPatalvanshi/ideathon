import { cn } from "@/lib/utils";

/** The 56-unit tile icons of the AasPass reference pages (index.html, signup.html). Static markup we own. */
const ICONS = {
  "scattered": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#FDE7F3\"/><rect x=\"11\" y=\"12\" width=\"15\" height=\"15\" rx=\"4\" fill=\"#7C3AED\" transform=\"rotate(-8 18 19)\"/><rect x=\"31\" y=\"10\" width=\"14\" height=\"14\" rx=\"4\" fill=\"#0F9D94\" transform=\"rotate(9 38 17)\"/><rect x=\"13\" y=\"32\" width=\"14\" height=\"13\" rx=\"4\" fill=\"#E08A0F\" transform=\"rotate(5 20 38)\"/><circle cx=\"38\" cy=\"38\" r=\"8\" fill=\"#D63A78\"/><path d=\"M38 34v8M34 38h8\" stroke=\"#fff\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>",
  "stale": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#FFE1EC\"/><rect x=\"12\" y=\"15\" width=\"32\" height=\"30\" rx=\"6\" fill=\"#fff\" stroke=\"#D63A78\" stroke-width=\"2.6\"/><path d=\"M12 24h32\" stroke=\"#D63A78\" stroke-width=\"2.6\"/><path d=\"M20 10v9M36 10v9\" stroke=\"#3B1F73\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M23 30l10 9M33 30l-10 9\" stroke=\"#D63A78\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "hidden": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#EFE7FF\"/><circle cx=\"25\" cy=\"25\" r=\"13\" fill=\"#fff\" stroke=\"#7C3AED\" stroke-width=\"3.4\"/><path d=\"M35 35l10 10\" stroke=\"#7C3AED\" stroke-width=\"4.5\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M25 33c-4-4-6-7-6-10a6 6 0 0112 0c0 3-2 6-6 10z\" fill=\"#E8165C\"/><circle cx=\"25\" cy=\"23\" r=\"2.2\" fill=\"#fff\"/>",
  "search": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#FDE7F3\"/><circle cx=\"25\" cy=\"25\" r=\"14\" fill=\"#fff\" stroke=\"#E8165C\" stroke-width=\"3.4\"/><path d=\"M36 36l9 9\" stroke=\"#3B1F73\" stroke-width=\"5\" stroke-linecap=\"round\"/><text x=\"25\" y=\"30\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"800\" fill=\"#3B1F73\">अA</text>",
  "deal": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#DDF7F2\"/><path d=\"M11 27L27 11h15a3 3 0 013 3v15L29 45a3 3 0 01-4 0L11 31a3 3 0 010-4z\" fill=\"#0F9D94\"/><circle cx=\"38\" cy=\"18\" r=\"3\" fill=\"#fff\"/><circle cx=\"26\" cy=\"31\" r=\"9\" fill=\"#fff\"/><path d=\"M26 26v5l4 3\" stroke=\"#D63A78\" stroke-width=\"2.6\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "visit": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#FFF0C2\"/><path d=\"M13 43c2-9 9-8 15-11s7-9 13-11\" stroke=\"#E08A0F\" stroke-width=\"3\" fill=\"none\" stroke-dasharray=\"1 6\" stroke-linecap=\"round\"/><circle cx=\"12\" cy=\"44\" r=\"4.5\" fill=\"#3B82F6\" stroke=\"#fff\" stroke-width=\"2\"/><path d=\"M41 28c-5-5-8-9-8-13a8 8 0 0116 0c0 4-3 8-8 13z\" fill=\"#E8165C\"/><circle cx=\"41\" cy=\"15\" r=\"3\" fill=\"#fff\"/>",
  "customers": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#EFE7FF\"/><path d=\"M14 20h28l-2.5 25h-23z\" fill=\"#7C3AED\"/><path d=\"M21 24v-7a7 7 0 0114 0v7\" stroke=\"#3B1F73\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M28 40c-4-4-6-6-6-9a6 6 0 0112 0c0 3-2 5-6 9z\" fill=\"#FFC53F\"/>",
  "merchants": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#FFEADB\"/><rect x=\"13\" y=\"25\" width=\"30\" height=\"21\" rx=\"3\" fill=\"#fff\" stroke=\"#3B1F73\" stroke-width=\"2.4\"/><path d=\"M12 11h32l4 13H8z\" fill=\"#E8551C\"/><path d=\"M20 11l-2 13h8V11zM36 11l2 13h-8V11z\" fill=\"#FFC53F\"/><rect x=\"18\" y=\"31\" width=\"9\" height=\"15\" rx=\"2\" fill=\"#7C3AED\"/><rect x=\"31\" y=\"31\" width=\"8\" height=\"7\" rx=\"1.5\" fill=\"#2EC4B6\"/>",
  "customer": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#EFE7FF\"/><path d=\"M14 20h28l-2.5 25h-23z\" fill=\"#7C3AED\"/><path d=\"M21 24v-7a7 7 0 0114 0v7\" stroke=\"#3B1F73\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M28 40c-4-4-6-6-6-9a6 6 0 0112 0c0 3-2 5-6 9z\" fill=\"#FFC53F\"/>",
  "merchant": "<rect width=\"56\" height=\"56\" rx=\"15\" fill=\"#FFEADB\"/><rect x=\"13\" y=\"25\" width=\"30\" height=\"21\" rx=\"3\" fill=\"#fff\" stroke=\"#3B1F73\" stroke-width=\"2.4\"/><path d=\"M12 11h32l4 13H8z\" fill=\"#E8551C\"/><path d=\"M20 11l-2 13h8V11zM36 11l2 13h-8V11z\" fill=\"#FFC53F\"/><rect x=\"18\" y=\"31\" width=\"9\" height=\"15\" rx=\"2\" fill=\"#7C3AED\"/><rect x=\"31\" y=\"31\" width=\"8\" height=\"7\" rx=\"1.5\" fill=\"#2EC4B6\"/>"
} as const;

export type SectionIconName = keyof typeof ICONS;

export function SectionIcon({ name, className }: { name: SectionIconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 56 56"
      aria-hidden="true"
      className={cn("size-14 shrink-0", className)}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}
