export { cn } from "cn"

/** Up to two capital letters from a name, for avatars. */
export function initials(name: string | undefined): string {
  if (!name) return "?"
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("")
}
