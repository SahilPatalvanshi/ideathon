import { BadgePercent, Clapperboard, MapPin, Store } from "lucide-react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

const POINTS = [
  { icon: Store, title: "Every nearby shop in one place", text: "Address, hours, phone and Instagram, without jumping between apps." },
  { icon: Clapperboard, title: "Fresh product reels", text: "Short videos straight from shopkeepers, not old posts." },
  { icon: BadgePercent, title: "Only live offers", text: "Offers disappear automatically after their end date." },
  { icon: MapPin, title: "One tap to directions", text: "Open any shop in Google Maps right away." },
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-stone-950 p-10 text-stone-100 lg:flex lg:flex-col">
        <div
          className="absolute inset-0 opacity-90"
          style={{
            backgroundImage:
              "radial-gradient(40rem 28rem at 0% 0%, rgb(234 88 12 / 0.45), transparent 60%), radial-gradient(36rem 26rem at 100% 100%, rgb(37 99 235 / 0.35), transparent 60%)",
          }}
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-dot-grid text-white/[0.06]" aria-hidden="true" />
        <div className="relative">
          <Brand className="text-white [&_span.text-brand]:text-orange-400" />
        </div>
        <div className="relative mt-auto max-w-lg">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">
            The right product, at the right nearby shop, with the right offer.
          </h2>
          <ul className="mt-10 grid gap-6">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon className="size-5 text-orange-300" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-stone-300">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-12 text-xs text-stone-400">Made for local shops and the people who love them.</p>
      </aside>

      <div className="bg-market-glow flex flex-col">
        <header className="flex h-16 items-center justify-between px-5 sm:px-8">
          <Brand className="lg:invisible" />
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center px-5 pb-12 pt-4 sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
