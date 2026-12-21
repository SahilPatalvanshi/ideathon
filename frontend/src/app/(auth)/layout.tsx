import { Brand } from "@/components/brand";
import { HeroScene } from "@/components/landing/hero-scene";
import { PressEffects } from "@/components/landing/press-effects";
import { ThemeMenu } from "@/components/theme-menu";

/** Login and signup, as in the reference pages: logo bar and form card on the left, the shop scene on the right. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="aas-page aas-hero min-h-dvh lg:pl-[min(520px,45vw)]">
      <PressEffects />
      <div className="relative h-[34svh] overflow-hidden lg:fixed lg:inset-y-0 lg:left-[min(520px,45vw)] lg:right-0 lg:h-auto">
        <HeroScene fit="slice" />
      </div>
      <main className="relative z-10 flex w-full flex-col justify-center gap-5 p-4 lg:-ml-[min(520px,45vw)] lg:min-h-dvh lg:w-[min(520px,45vw)] lg:px-8 lg:py-6">
        <div className="mx-auto flex w-full max-w-[27.5rem] items-center justify-between rounded-full bg-nav py-2.5 pl-5 pr-3 shadow-[0_0.5rem_1.5rem_var(--nav-shadow)]">
          <Brand className="text-2xl" />
          <ThemeMenu />
        </div>
        <div className="rise mx-auto w-full max-w-[27.5rem] rounded-[1.75rem] bg-nav p-5 shadow-[0_0.9rem_2.25rem_var(--search-shadow)] sm:p-7">
          {children}
        </div>
      </main>
    </div>
  );
}
