"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";

/** Warm-to-cool gradient pairs from the AasPass palette; a name always gets the same one. */
const GRADIENTS = [
  "from-[#ff5c9b] to-[#d6145f]",
  "from-[#9b6cf0] to-[#431cc9]",
  "from-[#2cc4b5] to-[#0f7f78]",
  "from-[#f6b13a] to-[#d07a06]",
  "from-[#f06aa0] to-[#b52a66]",
  "from-[#6aa8ff] to-[#2f64c8]",
];

function gradientFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADIENTS[hash % GRADIENTS.length]!;
}

/** A person's photo, or their initials on a colourful gradient while there is none (or it fails to load). */
export function UserAvatar({
  name,
  photoUrl,
  className,
  textClassName,
}: {
  name: string | undefined;
  photoUrl?: string | null;
  className?: string;
  textClassName?: string;
}) {
  return (
    <Avatar className={className}>
      {photoUrl ? <AvatarImage src={photoUrl} alt="" /> : null}
      <AvatarFallback
        className={cn(
          "bg-gradient-to-br font-bold text-white",
          gradientFor(name ?? "?"),
          textClassName ?? "text-xs",
        )}
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
