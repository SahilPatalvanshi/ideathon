import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { HeroScene } from "@/components/landing/hero-scene";
import { IllDeal, IllReels, IllSearch, IllWalk } from "@/components/landing/illustrations";
import { ThemeToggle } from "@/components/theme-toggle";

const POINTS = [
  { Ill: IllSearch, title: "Search in your language", text: "English, Hindi, Gujarati, Hinglish or Gujlish, typos welcome." },
  { Ill: IllDeal, title: "Only live offers", text: "Every offer shows its end date and disappears after it." },
  { Ill: IllReels, title: "Reels from local shops", text: "Short videos straight from shopkeepers near you." },
  { Ill: IllWalk, title: "Nearest first", text: "Walking time to every shop, directions in one tap." },
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="aas-hero relative hidden overflow-hidden bg-[var(--bg)] text-[var(--ink)] lg:flex lg:flex-col">
        <div className="absolute inset-0 opacity-70">
          <HeroScene fit="slice" />
        </div>
        <div
          className="absolute inset-0 bg-gradient-to-t from-[rgba(var(--veil),0.98)] via-[rgba(var(--veil),0.75)] to-[rgba(var(--veil),0.1)]"
          aria-hidden="true"
        />
        <div className="relative p-10">
          <Brand />
        </div>
        <div className="relative mt-auto max-w-lg p-10 pt-0">
          <h2 className="font-heading text-5xl font-extrabold leading-[1] tracking-[-0.03em]">Know before you go</h2>
          <p className="mt-3 text-lg font-medium text-[var(--aas-muted)]">
            Offers, details and locations of shops near you, in one app.
          </p>
          <ul className="mt-8 grid gap-4">
            {POINTS.map(({ Ill, title, text }) => (
              <li key={title} className="flex items-center gap-4">
                <Ill className="size-11 shrink-0" />
                <div>
                  <p className="font-bold">{title}</p>
                  <p className="text-sm text-[var(--aas-muted)]">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="bg-market-glow flex flex-col">
        <header className="flex h-16 items-center justify-between gap-3 px-5 sm:px-8">
          <Brand className="lg:hidden" />
          <Link
            href="/"
            className="hidden items-center gap-1.5 rounded-lg text-sm font-semibold text-muted-foreground hover:text-foreground lg:inline-flex"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to home
          </Link>
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center px-5 pb-12 pt-4 sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
