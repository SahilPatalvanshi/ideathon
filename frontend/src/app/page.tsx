import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Brand, Wordmark } from "@/components/brand";
import { HeroScene } from "@/components/landing/hero-scene";
import { LiveStats } from "@/components/landing/live-stats";
import { PressEffects } from "@/components/landing/press-effects";
import { SectionIcon, type SectionIconName } from "@/components/landing/section-icon";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { ThemeMenu } from "@/components/theme-menu";
import { Button } from "@/components/ui/button";

interface Tile {
  icon: SectionIconName;
  title: string;
  text: string;
}

const PROBLEMS: Tile[] = [
  { icon: "scattered", title: "Information is scattered", text: "Details on Google, products on Instagram, offers on a poster." },
  { icon: "stale", title: "Offers go stale", text: "Old posts keep showing discounts that have ended." },
  { icon: "hidden", title: "Good shops stay hidden", text: "People don't know which nearby shop has what they need." },
];

const STEPS: Tile[] = [
  { icon: "search", title: "Search", text: "Search for a product or service in your own words and see which nearby shops have it." },
  { icon: "deal", title: "Check the deal", text: "See the price, the live offer and when it ends. Every shop sets its own offer, so discounts differ." },
  { icon: "visit", title: "Visit", text: "Open directions in Google Maps. Check the route and distance before you step out." },
];

const AUDIENCES: { icon: SectionIconName; title: string; cta: string; href: string; points: string[] }[] = [
  {
    icon: "customers",
    title: "For Customers",
    cta: "Start exploring",
    href: "/signup?role=customer",
    points: [
      "Check what nearby shops sell before you leave home",
      "See full product details, videos and the latest updates from each shop",
      "Save your favourite shops and get directions in one tap",
      "See only current offers, each with a clear end date",
      "Easily share a shop's reels with friends and family",
    ],
  },
  {
    icon: "merchants",
    title: "For Merchants",
    cta: "List your shop free",
    href: "/signup?role=shopkeeper",
    points: [
      "Manage shop details, products, offers and videos in one app and website, not many accounts",
      "Update once, and Customers see the latest prices, stock and offers",
      "Promote products with short videos and attached offers",
      "Get clear insights on who views your offers and from where, to plan your next move",
    ],
  },
];

function Nav() {
  return (
    <nav
      aria-label="Main"
      className="absolute inset-x-3 top-3 z-20 mx-auto grid h-15 max-w-[70rem] grid-cols-[1fr_auto] items-center gap-2 rounded-full bg-nav pl-4 pr-2 shadow-[0_0.6rem_2rem_var(--nav-shadow)] backdrop-blur sm:inset-x-6 sm:top-6 sm:h-[4.75rem] sm:pl-8 sm:pr-4 lg:grid-cols-[1fr_auto_1fr]"
    >
      <Brand className="sm:text-2xl" />
      <div className="hidden items-center gap-10 whitespace-nowrap font-semibold lg:flex">
        <a href="#how" className="rounded hover:text-(--accent-hover)">How it works</a>
        <a href="#shop" className="rounded hover:text-(--accent-hover)">List your shop</a>
      </div>
      <div className="flex items-center justify-end gap-1.5 sm:gap-2.5">
        <InstallAppButton />
        <ThemeMenu />
        <Button
          className="h-10 bg-(--btn-bg) px-4 text-[0.95rem] font-semibold text-(--btn-ink) shadow-none hover:bg-(--btn-bg) hover:opacity-85 sm:px-6"
          render={<Link href="/login" />}
          nativeButton={false}
        >
          Log in
        </Button>
        <Button
          className="hidden h-10 bg-(--btn2-bg) px-6 text-[0.95rem] font-semibold text-(--btn2-ink) hover:bg-(--btn2-bg) hover:opacity-90 sm:inline-flex"
          render={<Link href="/signup" />}
          nativeButton={false}
        >
          Get started
        </Button>
      </div>
    </nav>
  );
}

function Hero() {
  return (
    <section className="aas-hero relative min-h-[max(100svh,640px)] overflow-hidden bg-[var(--bg)] text-[var(--ink)] transition-colors">
      <div className="absolute inset-0 mx-auto max-w-[1600px]">
        <HeroScene />
      </div>
      {/* Phones: fade the bottom of the scene so the text reads well. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-[62%] bg-gradient-to-t from-[rgba(var(--veil),0.97)] from-30% to-transparent md:hidden"
      />
      <Nav />
      <div className="relative z-10 mx-auto flex min-h-[inherit] max-w-6xl flex-col justify-end px-5 pb-8 pt-28 sm:px-8 md:justify-center md:pb-24">
        <header className="rise relative max-w-[30rem]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-16 -z-10 hidden h-[34rem] w-[38rem] bg-[radial-gradient(ellipse_at_28%_50%,rgba(var(--veil),0.97)_0%,rgba(var(--veil),0.93)_45%,rgba(var(--veil),0)_72%)] md:block"
          />
          <h1 className="font-heading text-[3rem] font-extrabold leading-[0.98] tracking-[-0.04em] sm:text-[4.5rem] lg:text-[5.5rem]">
            Know
            <br />
            before
            <br />
            you go
          </h1>
          <p className="mt-5 max-w-[24rem] text-base font-medium leading-relaxed text-[var(--aas-muted)] sm:text-lg">
            Offers, details and locations near you. Check the deal and find the shop before you step out.
          </p>
          <form action="/customer/search" method="get" role="search" className="mt-6 flex h-15 w-full max-w-[26rem] items-center gap-3 rounded-full bg-[var(--search-bg)] pl-5 pr-2 shadow-[0_0.9rem_2.2rem_var(--search-shadow)] sm:h-[4.5rem] sm:pl-7">
            <svg aria-hidden="true" viewBox="0 0 24 30" className="h-6 w-5 shrink-0">
              <path fill="var(--fx-strong)" d="M12 29C5 20 2 16 2 11a10 10 0 0120 0c0 5-3 9-10 18z" />
              <circle cx="12" cy="11" r="4" fill="#fff" />
            </svg>
            <i className="h-6 w-px shrink-0 bg-[var(--search-line)]" aria-hidden="true" />
            <label htmlFor="hero-q" className="sr-only">Product, service or offer</label>
            <input
              id="hero-q"
              name="q"
              required
              minLength={2}
              maxLength={60}
              placeholder="Shoes, haircut, kurti…"
              className="min-w-0 flex-1 bg-transparent text-base font-medium text-[var(--ink)] outline-none placeholder:text-[var(--aas-muted)] placeholder:opacity-75"
            />
            <button
              type="submit"
              aria-label="Search nearby shops"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--go-bg)] text-xl text-[var(--go-ink)] transition-transform hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-hover)] sm:size-[3.1rem]"
            >
              <ArrowRight className="size-5" aria-hidden="true" />
            </button>
          </form>
        </header>
      </div>
    </section>
  );
}

function SectionTitle({ eyebrow, title, id }: { eyebrow: string; title: string; id: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-sm font-extrabold uppercase tracking-[0.08em]">{eyebrow}</p>
      <h2 id={id} className="mt-2 font-heading text-[1.7rem] font-bold leading-tight sm:text-4xl">{title}</h2>
    </div>
  );
}

const CARD = "rounded-[1.25rem] bg-card p-6 shadow-[0_0.5rem_1.5rem_var(--nav-shadow)]";

function Tiles({ tiles, numbered = false }: { tiles: Tile[]; numbered?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className="mt-8 grid gap-5 md:grid-cols-3">
      {tiles.map(({ icon, title, text }, i) => (
        <li key={title} className={`relative ${CARD}`}>
          {numbered && (
            <span className="absolute right-6 top-3 font-heading text-5xl font-extrabold text-[#7c3aed]/20 dark:text-[#b79cff]/35" aria-hidden="true">
              {i + 1}
            </span>
          )}
          <SectionIcon name={icon} />
          <h3 className="mt-3.5 text-[1.2rem] font-bold">{title}</h3>
          <p className="mt-2 leading-normal text-muted-foreground">{text}</p>
        </li>
      ))}
    </List>
  );
}

const SECTION = "mx-auto max-w-[70rem] scroll-mt-4 px-5 py-9 sm:px-8 sm:py-[4.5rem]";

export default function HomePage() {
  return (
    <div className="aas-page flex min-h-dvh flex-col">
      <PressEffects />
      <main className="flex-1">
        <Hero />

        <section id="problem" aria-labelledby="problem-title" className={SECTION}>
          <SectionTitle id="problem-title" eyebrow="The problem" title="Local shops are everywhere. Discovering them isn't always easy." />
          <Tiles tiles={PROBLEMS} />
        </section>

        <section id="how" aria-labelledby="how-title" className={SECTION}>
          <SectionTitle id="how-title" eyebrow="How it works" title="Three steps from search to shop" />
          <Tiles tiles={STEPS} numbered />
        </section>

        <section id="shop" aria-label="Who it's for" className={`${SECTION} grid gap-5 md:grid-cols-2`}>
          {AUDIENCES.map(({ icon, title, cta, href, points }) => (
            <div key={title} className={`flex flex-col items-start ${CARD} sm:p-8`}>
              <SectionIcon name={icon} />
              <h2 className="mt-3.5 font-heading text-[1.35rem] font-bold">{title}</h2>
              <ul className="mb-7 mt-4 grid flex-1 content-start gap-3.5">
                {points.map((point) => (
                  <li key={point} className="flex items-start gap-3 leading-snug">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-tick text-white">
                      <Check className="size-3" strokeWidth={4} aria-hidden="true" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
              <Button size="lg" className="h-12 bg-tick px-6 font-bold text-white hover:bg-tick hover:opacity-90" render={<Link href={href} />} nativeButton={false}>
                {cta} <ArrowRight aria-hidden="true" />
              </Button>
            </div>
          ))}
        </section>

        <section id="numbers" aria-labelledby="numbers-title" className={SECTION}>
          <h2 id="numbers-title" className="text-center font-heading text-[1.7rem] font-bold sm:text-4xl">
            <Wordmark /> today
          </h2>
          <div className="mt-8">
            <LiveStats />
          </div>
        </section>

        <section className={SECTION}>
          <div className="rounded-[1.75rem] bg-[#592eb8] px-6 py-12 text-center text-white">
            <h2 className="font-heading text-[1.7rem] font-bold sm:text-4xl">
              Your next deal is <Wordmark onDark />.
            </h2>
            <p className="mb-6 mt-4 text-[#ffe0c2]">Free for Customers and for Merchants. Set up in under two minutes.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button size="lg" className="h-12 bg-[#ffe0c2] px-6 font-bold text-[#3b1f73] hover:bg-[#ffe0c2] hover:opacity-90" render={<Link href="/signup?role=customer" />} nativeButton={false}>
                I&apos;m a Customer <ArrowRight aria-hidden="true" />
              </Button>
              <Button size="lg" className="h-12 bg-[#ffe0c2] px-6 font-bold text-[#3b1f73] hover:bg-[#ffe0c2] hover:opacity-90" render={<Link href="/signup?role=shopkeeper" />} nativeButton={false}>
                I&apos;m a Merchant
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-[70rem] flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:px-8">
        <Brand />
        <p>Offers, details and locations of shops near you.</p>
        <p>© AasPass</p>
      </footer>
    </div>
  );
}
