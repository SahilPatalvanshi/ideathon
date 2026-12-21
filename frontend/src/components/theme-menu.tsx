"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setPalette, usePalette, type Palette } from "@/lib/palette";
import { cn } from "@/lib/utils";

const PALETTES: { value: Palette; label: string; swatch: string }[] = [
  { value: "orange", label: "Orange", swatch: "linear-gradient(135deg, #e2561a 50%, #3b1f73 50%)" },
  { value: "violet", label: "Violet", swatch: "linear-gradient(135deg, #431cc9 50%, #ef1c74 50%)" },
];

const MODES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Same as device", icon: Monitor },
];

const OPTION =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-sm font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50";

/** The same choices laid out on the Profile page, for every signed-in role (spec 012). */
export function ThemeOptions() {
  const { theme, setTheme } = useTheme();
  const palette = usePalette();
  return (
    <div className="grid gap-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Colour theme</legend>
        <div className="grid grid-cols-2 gap-2">
          {PALETTES.map(({ value, label, swatch }) => (
            <label key={value} className={cn(OPTION, palette === value ? "border-primary bg-primary/8" : "hover:bg-muted/60")}>
              <input type="radio" name="palette" className="sr-only" checked={palette === value} onChange={() => setPalette(value)} />
              <span className="size-5 rounded-full ring-1 ring-foreground/15" style={{ background: swatch }} aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Mode</legend>
        <div className="grid gap-2">
          {MODES.map(({ value, label, icon: Icon }) => (
            <label key={value} className={cn(OPTION, theme === value ? "border-primary bg-primary/8" : "hover:bg-muted/60")}>
              <input type="radio" name="mode" className="sr-only" checked={theme === value} onChange={() => setTheme(value)} />
              <Icon className="size-5" aria-hidden="true" /> {label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/** Theme button before login (landing, login, signup). Signed-in users change it on their Profile page. */
export function ThemeMenu() {
  const { theme, setTheme } = useTheme();
  const palette = usePalette();

  // The button's icon swaps through the `dark` class: the server can't know the theme, and
  // rendering it from state would cause a hydration mismatch. The menu itself only renders once open.
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" className="bg-secondary text-secondary-foreground" aria-label="Change theme" title="Change theme" />
        }
      >
        <Sun className="hidden size-5 dark:block" aria-hidden="true" />
        <Moon className="size-5 dark:hidden" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 rounded-2xl p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Colour theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={palette} onValueChange={(value) => setPalette(value as Palette)}>
            {PALETTES.map(({ value, label, swatch }) => (
              <DropdownMenuRadioItem key={value} value={value} className="min-h-10 gap-2.5 rounded-xl font-semibold">
                <span className="size-5 rounded-full ring-1 ring-foreground/15" style={{ background: swatch }} aria-hidden="true" />
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Mode</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as string)}>
            {MODES.map(({ value, label, icon: Icon }) => (
              <DropdownMenuRadioItem key={value} value={value} className="min-h-10 gap-2.5 rounded-xl">
                <Icon className="size-5" aria-hidden="true" /> {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
