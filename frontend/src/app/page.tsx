import Link from "next/link";
import {
  ArrowRight,
  BadgePercent,
  BarChart3,
  Clapperboard,
  Clock,
  AtSign,
  MapPin,
  Navigation,
  Search,
  Store,
  TimerOff,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const PROBLEMS = [
  { icon: Search, title: "Scattered information", text: "Shop details on Google, products on Instagram, offers nowhere." },
  { icon: TimerOff, title: "Outdated offers", text: "Reels keep showing discounts that ended weeks ago." },
  { icon: Store, title: "Hidden local shops", text: "People don't know which nearby shop sells what they need." },
];

const CUSTOMER_FEATURES = [
  { icon: Clapperboard, text: "Scroll product reels from shops near you" },
  { icon: BadgePercent, text: "See only live offers, with their end date" },
  { icon: Navigation, text: "Open any shop in Google Maps with one tap" },
];

const SHOPKEEPER_FEATURES = [
  { icon: Store, text: "Put your shop online for free, no website needed" },
  { icon: Clapperboard, text: "Upload reels and attach an offer to each" },
  { icon: BarChart3, text: "See views, likes and saves in one dashboard" },
];

function PhoneMock() {
  return (
    <div className="relative mx-auto w-full max-w-[300px]" aria-hidden="true">
      <div className="absolute -inset-8 rounded-[3rem] bg-gradient-to-br from-[#6d4aff]/30 to-[#ef1c74]/25 blur-3xl" />
      <div className="relative rounded-[2.5rem] border-8 border-stone-900 bg-stone-900 shadow-2xl dark:border-stone-800">
        <div className="relative aspect-[9/17] overflow-hidden rounded-[1.9rem] bg-gradient-to-br from-[#431cc9] via-[#7b2ff7] to-[#ef1c74]">
          <div className="absolute inset-0 bg-dot-grid text-white/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          <span className="absolute left-4 top-5 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#d6145f] shadow">
            20% OFF
          </span>
          <Clapperboard className="absolute left-1/2 top-[38%] size-12 -translate-x-1/2 text-white/85" />
          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
            <p className="text-xs font-semibold text-white/80">StepUp Footwear · Satellite</p>
            <p className="mt-1 font-bold leading-snug">New white sneakers just arrived!</p>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/15 p-2.5 text-xs backdrop-blur">
              <Clock className="size-4 shrink-0" />
              <span>Offer ends 20 Dec · 3 days left</span>
            </div>
            <div className="mt-2 flex gap-2">
              <span className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-xs font-bold text-stone-900">
                <Store className="size-3.5" /> View shop
              </span>
              <span className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-bold">
                <MapPin className="size-3.5" /> Directions
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-band sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Brand onBand />
          <div className="ml-auto flex items-center gap-1 sm:gap-2 [&_button:hover]:bg-white/15 [&_button]:text-white">
            <InstallAppButton />
            <ThemeToggle />
            <Button variant="ghost" className="text-white hover:bg-white/15 hover:text-white" render={<Link href="/login" />} nativeButton={false}>
              Log in
            </Button>
            <Button render={<Link href="/signup" />} nativeButton={false} className="hidden bg-hot text-hot-foreground hover:bg-hot/90 sm:inline-flex">
              Get started
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-band relative overflow-hidden">
          <div className="absolute inset-0 bg-dot-grid text-white/[0.07]" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:py-24">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-sm font-semibold text-white">
                <MapPin className="size-4 text-band-accent" aria-hidden="true" /> Local shops of Ahmedabad, one app
              </p>
              <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
                The right product, at the <span className="text-band-accent">right nearby shop</span>, with the right offer.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-white/85">
                Stop jumping between Google, Instagram and shop to shop. See what nearby shops sell, watch their reels and grab
                offers that are actually still live.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button size="lg" className="bg-hot text-hot-foreground hover:bg-hot/90" render={<Link href="/signup?role=customer" />} nativeButton={false}>
                  I&apos;m shopping <ArrowRight aria-hidden="true" />
                </Button>
                <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white" render={<Link href="/signup?role=shopkeeper" />} nativeButton={false}>
                  <Store aria-hidden="true" /> I own a shop
                </Button>
              </div>
              <p className="mt-4 text-sm text-white/80">Free for shoppers and shopkeepers.</p>
            </div>
            <PhoneMock />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">Buying locally shouldn&apos;t take five apps</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {PROBLEMS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border bg-card p-6">
                <span className="grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-bold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y bg-card/60">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-2">
            {[
              { title: "For customers", features: CUSTOMER_FEATURES, cta: "Start exploring", href: "/signup?role=customer", tone: "text-map" },
              { title: "For shopkeepers", features: SHOPKEEPER_FEATURES, cta: "List your shop free", href: "/signup?role=shopkeeper", tone: "text-brand" },
            ].map((side) => (
              <div key={side.title} className="flex flex-col rounded-3xl border bg-background p-8">
                <h2 className="text-2xl font-bold tracking-tight">{side.title}</h2>
                <ul className="mt-6 grid flex-1 gap-4">
                  {side.features.map(({ icon: Icon, text }) => (
                    <li key={text} className="flex items-center gap-3">
                      <Icon className={`size-5 shrink-0 ${side.tone}`} aria-hidden="true" />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
                <Button variant="outline" className="mt-8 w-fit" render={<Link href={side.href} />} nativeButton={false}>
                  {side.cta} <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <Brand />
        <p className="flex items-center gap-1.5">
          <AtSign className="size-4" aria-hidden="true" /> Promote your shop for free, no influencer needed.
        </p>
      </footer>
    </div>
  );
}
