import { ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { ROLE_LABEL } from "@/lib/roles";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const STYLES: Record<Role, string> = {
  admin: "bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300",
  shopkeeper: "bg-pink-100 text-pink-800 dark:bg-pink-500/15 dark:text-pink-300",
  customer: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
};

const ICONS = { admin: ShieldCheck, shopkeeper: Store, customer: ShoppingBag } as const;

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  const Icon = ICONS[role];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        STYLES[role],
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {ROLE_LABEL[role]}
    </span>
  );
}
