import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A rounded select with an icon and a hidden label (map filters, search filters). */
export function PillSelect({
  id,
  label,
  value,
  onChange,
  icon: Icon,
  disabled,
  className,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon: LucideIcon;
  disabled?: boolean;
  /** For the select itself, e.g. another colour when a filter is on. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("pointer-events-auto relative", disabled && "opacity-60")}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      {/* Above the select, whose blurred background would hide it. */}
      <Icon className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-primary" aria-hidden="true" />
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-11 max-w-[13rem] appearance-none truncate rounded-full border bg-card/95 pl-9 pr-8 text-sm font-semibold shadow-md outline-none backdrop-blur focus-visible:ring-3 focus-visible:ring-ring/50",
          className,
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </div>
  );
}
