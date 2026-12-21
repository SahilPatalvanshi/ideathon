import Link from "next/link";
import { ArrowRight, Check, Store, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { HeroScene } from "@/components/landing/hero-scene";
import {
  IllChart,
  IllDeal,
  IllExpired,
  IllHidden,
  IllReels,
  IllScattered,
  IllSearch,
  IllWalk,
} from "@/components/landing/illustrations";
import { LiveStats } from "@/components/landing/live-stats";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const PROBLEMS = [
  { Ill: IllScattered, title: "Information is scattered", text: "Shop details on Google, products on Instagram, offers on a poster at the counter." },
  { Ill: IllExpired, title: "Offers go stale", text: "Old posts keep showing discounts that ended weeks ago, so people stop trusting them." },
  { Ill: IllHidden, title: "Good local shops stay hidden", text: "People don't know which shop down the road has what they need, or at what price." },
];

const STEPS = [
  { Ill: IllSearch, title: "Search the way you speak", text: "Type joota, जूते, બૂટ or even shoos. AasPass understands English, Hindi, Gujarati, Hinglish and Gujlish, typos included." },
  { Ill: IllDeal, title: "Check the deal first", text: "See the price, the live offer and when it ends, the shop's reels and its whole catalog, before you leave home." },
  { Ill: IllWalk, title: "Walk in or get directions", text: "Shops are sorted nearest first with walking time. One tap opens the route in Google Maps." },
];

/** Before vs after, as facts of how the product works (no invented sales figures). */
const IMPROVES = [
  { label: "Apps to check before buying", before: "4–5", after: "1", note: "Shop page, catalog, offers, reels and map in one place" },
  { label: "Expired offers shown to you", before: "Many", after: "0", note: "Every offer has an end date and disappears after it" },
  { label: "Languages you can search in", before: "1", after: "5", note: "Plus spelling mistakes, Hinglish and Gujlish" },
  { label: "Cost to put a shop online", before: "₹10,000+", after: "₹0", note: "No website or influencer needed" },
  { label: "Time to see what's nearby", before: "Hours", after: "Seconds", note: "Nearest shops first, with walking time" },
  { label: "Who saw your offer", before: "Unknown", after: "Counted", note: "Shopkeepers see views, saves and viewer areas" },
];

const AUDIENCES = [
  {
    title: "For shoppers",
    Ill: IllReels,
    cta: "Start exploring",
    href: "/signup?role=customer",
    points: [
      "Search products and services across nearby shops",
      "Scroll reels from local shops, like Instagram",
      "Save shops and reels, open any shop in Maps",
      "Only live offers, each with its end date",
    ],
  },
  {
    title: "For shopkeepers",
    Ill: IllChart,
    cta: "List your shop free",
    href: "/signup?role=shopkeeper",
    points: [
      "A shop page with catalog, photos and map pin",
      "Search tags in 5 languages made for you by AI",
      "Post reels and attach an offer to each",
      "See who viewed your offers and from which area",
    ],
  },
];

function Nav() {
  return (
    <nav
      aria-label="Main"
      className="absolute inset-x-3 top-3 z-20 mx-auto flex h-15 max-w-6xl items-center gap-2 rounded-full bg-white/95 pl-4 pr-2 shadow-[0_0.6rem_2rem_rgba(180,80,30,0.14)] backdrop-blur sm:inset-x-6 sm:top-5 sm:h-18 sm:pl-6 sm:pr-3 dark:bg-[rgba(44,24,84,0.94)] dark:shadow-[0_0.6rem_2rem_rgba(0,0,0,0.4)]"
    >
      <Brand />
      <div className="mx-auto hidden items-center gap-8 whitespace-nowrap text-[0.95rem] font-semibold text-[#2d1287] lg:flex dark:text-[#ffb3d1]">
        <a href="#how" className="rounded hover:text-[#d6145f] dark:hover:text-[#ffd3e4]">How it works</a>
        <a href="#numbers" className="rounded hover:text-[#d6145f] dark:hover:text-[#ffd3e4]">In numbers</a>
        <Link href="/signup?role=shopkeeper" className="rounded hover:text-[#d6145f] dark:hover:text-[#ffd3e4]">List your shop</Link>
      </div>
      <div className="ml-auto flex items-center gap-1.5 lg:ml-0 [&_button]:rounded-full [&_button]:text-[#2d1287] dark:[&_button]:text-[#ffb3d1]">
        <InstallAppButton />
        <ThemeToggle />
        <Button
          variant="ghost"
          className="h-10 rounded-full bg-[#f3f0ff] px-5 font-semibold text-[#2d1287] hover:bg-[#ebe2f8] dark:bg-[rgba(255,154,92,0.15)] dark:text-[#ffb3d1] dark:hover:bg-[rgba(255,154,92,0.25)]"
          render={<Link href="/login" />}
          nativeButton={false}
        >
          Log in
        </Button>
        <Button
          className="hidden h-10 rounded-full bg-[#2d1287] px-5 font-semibold text-white hover:bg-[#16112b] sm:inline-flex dark:bg-[#ff4d8d] dark:text-[#140b33] dark:hover:bg-[#ff5c9b]"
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
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#d6145f] shadow-sm dark:bg-white/10 dark:text-[#ffb3d1]">
            <span className="size-2 rounded-full bg-[#ef1c74]" aria-hidden="true" /> Local shops, one app
          </p>
          <h1 className="font-heading text-[3rem] font-extrabold leading-[0.98] tracking-[-0.04em] sm:text-[4.5rem] lg:text-[5.5rem]">
            Know
            <br />
            before
            <br />
            you go
          </h1>
          <p className="mt-5 max-w-[24rem] text-base font-medium leading-relaxed text-[var(--aas-muted)] sm:text-lg">
            Offers, details and locations of shops near you. Check the deal and find the shop before you step out.
          </p>
          <form action="/customer/search" method="get" role="search" className="mt-6 flex h-15 w-full max-w-[26rem] items-center gap-3 rounded-full bg-[var(--search-bg)] pl-5 pr-2 shadow-[0_0.9rem_2.2rem_var(--search-shadow)] sm:h-[4.5rem] sm:pl-7">
            <svg aria-hidden="true" viewBox="0 0 24 30" className="h-6 w-5 shrink-0">
              <path fill="#ef1c74" d="M12 29C5 20 2 16 2 11a10 10 0 0120 0c0 5-3 9-10 18z" />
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

function SectionTitle({ eyebrow, title, text, id }: { eyebrow: string; title: string; text?: string; id?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-bold uppercase tracking-wider text-brand">{eyebrow}</p>
      <h2 id={id} className="mt-2 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
      {text && <p className="mt-3 text-muted-foreground sm:text-lg">{text}</p>}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex-1">
        <Hero />

        <section aria-labelledby="problem-title" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <SectionTitle id="problem-title" eyebrow="The problem" title="Buying locally shouldn't take five apps" />
          <ul className="mt-12 grid gap-4 md:grid-cols-3">
            {PROBLEMS.map(({ Ill, title, text }) => (
              <li key={title} className="rounded-3xl border bg-card p-6 shadow-sm">
                <Ill className="size-14" />
                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                <p className="mt-1.5 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="how" aria-labelledby="how-title" className="scroll-mt-6 border-y bg-card/60">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <SectionTitle id="how-title" eyebrow="How it works" title="Three steps from search to shop" />
            <ol className="mt-12 grid gap-4 md:grid-cols-3">
              {STEPS.map(({ Ill, title, text }, i) => (
                <li key={title} className="relative rounded-3xl border bg-background p-6">
                  <span className="absolute right-5 top-5 font-heading text-5xl font-extrabold text-primary/15" aria-hidden="true">
                    {i + 1}
                  </span>
                  <Ill className="size-14" />
                  <h3 className="mt-5 text-lg font-bold">{title}</h3>
                  <p className="mt-1.5 text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="numbers" aria-labelledby="numbers-title" className="scroll-mt-6 mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <SectionTitle
            id="numbers-title"
            eyebrow="In numbers"
            title="AasPass today"
            text="Live from the platform, counted just now."
          />
          <div className="mt-12">
            <LiveStats />
          </div>

          <h3 className="mt-20 text-center font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">
            What changes with AasPass
          </h3>
          <div className="mt-8 overflow-hidden rounded-3xl border bg-card shadow-sm">
            <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,3fr)] gap-4 border-b bg-muted/60 px-6 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground md:grid">
              <span>What</span>
              <span>Without</span>
              <span>With AasPass</span>
              <span>Why</span>
            </div>
            <ul className="divide-y">
              {IMPROVES.map((row) => (
                <li
                  key={row.label}
                  className="grid grid-cols-2 gap-x-4 gap-y-2 px-5 py-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,3fr)] md:items-center md:px-6"
                >
                  <span className="col-span-2 font-semibold md:col-span-1">{row.label}</span>
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <X className="size-4 shrink-0 text-destructive" aria-hidden="true" />
                    <span className="sr-only">Without: </span>
                    <span className="line-through decoration-destructive/40">{row.before}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-heading text-lg font-extrabold text-success">
                    <Check className="size-4 shrink-0" aria-hidden="true" />
                    <span className="sr-only">With AasPass: </span>
                    {row.after}
                  </span>
                  <span className="col-span-2 text-sm text-muted-foreground md:col-span-1">{row.note}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-label="Who it's for" className="border-y bg-card/60">
          <div className="mx-auto grid max-w-6xl gap-5 px-5 py-20 sm:px-8 md:grid-cols-2">
            {AUDIENCES.map(({ title, Ill, cta, href, points }) => (
              <div key={title} className="flex flex-col rounded-3xl border bg-background p-7 sm:p-8">
                <Ill className="size-16" />
                <h2 className="mt-5 font-heading text-2xl font-extrabold tracking-tight">{title}</h2>
                <ul className="mt-5 grid flex-1 gap-3">
                  {points.map((point) => (
                    <li key={point} className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <Button size="lg" className="mt-8 w-fit rounded-full" render={<Link href={href} />} nativeButton={false}>
                  {cta} <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="bg-band relative overflow-hidden rounded-[2rem] px-6 py-12 text-center sm:px-12 sm:py-16">
            <div className="absolute inset-0 bg-dot-grid text-white/[0.07]" aria-hidden="true" />
            <h2 className="relative font-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Your next deal is <span className="text-band-accent">aas pass</span>.
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-white/85 sm:text-lg">
              Free for shoppers and for shopkeepers. Set up in under two minutes.
            </p>
            <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button size="lg" className="rounded-full bg-[#ff4d8d] text-[#140b33] hover:bg-[#ff5c9b]" render={<Link href="/signup?role=customer" />} nativeButton={false}>
                I&apos;m shopping <ArrowRight aria-hidden="true" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="rounded-full border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                render={<Link href="/signup?role=shopkeeper" />}
                nativeButton={false}
              >
                <Store aria-hidden="true" /> I own a shop
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:px-8">
          <Brand />
          <p>Offers, details and locations of shops near you.</p>
          <p>© AasPass</p>
        </div>
      </footer>
    </div>
  );
}
