import { createLucideIcon } from "lucide-react";

/**
 * The one icon for "Saved" everywhere: a bold bookmark with round corners and a deep notch.
 * Outline when not saved; add `fill-current` when saved. Works anywhere a Lucide icon does.
 */
export const SavedIcon = createLucideIcon("saved", [
  ["path", { d: "M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16l-8-6.2z", strokeWidth: "2.4", key: "saved" }],
]);
