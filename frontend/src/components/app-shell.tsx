"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  ChartColumn,
  Eye,
  Clapperboard,
  Flag,
  Home,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
  Store,
  TicketPercent,
  UserRound,
  Users,
} from "lucide-react";
import { Suspense, useSyncExternalStore, type ReactNode } from "react";
import { Brand, BrandMark } from "@/components/brand";
import { ChatLauncher } from "@/components/chat/chat-launcher";
import { HeaderSearch } from "@/components/customer/header-search";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { UserProvider, useUser } from "@/components/user-provider";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/roles";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SavedIcon } from "@/components/saved-icon";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  soon?: boolean;
  /** Shorter label for the mobile bottom bar. */
  short?: string;
  /** Left out of the mobile bottom bar (still in the account menu), to keep it to five items. */
  desktopOnly?: boolean;
}

const NAV: Record<Role, NavItem[]> = {
  admin: [
    { label: "Overview", href: "/admin", icon: LayoutDashboard },
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Offer insights", href: "/admin/offers", icon: Eye },
    { label: "Reports", href: "/admin/reports", icon: Flag },
    { label: "AI assistant", short: "AI", href: "/admin/ai", icon: Bot },
    { label: "Profile", href: "/admin/profile", icon: UserRound, desktopOnly: true },
  ],
  shopkeeper: [
    { label: "Insights", href: "/shopkeeper", icon: ChartColumn },
    { label: "Offer insights", short: "Viewers", href: "/shopkeeper/offer-insights", icon: Eye, desktopOnly: true },
    { label: "My shop", href: "/shopkeeper/shop", icon: Store },
    { label: "Catalog", href: "/shopkeeper/catalog", icon: Package },
    { label: "Reels", href: "/shopkeeper/reels", icon: Clapperboard },
    { label: "Offers", href: "/shopkeeper/offers", icon: TicketPercent },
    { label: "Profile", href: "/shopkeeper/profile", icon: UserRound, desktopOnly: true },
  ],
  customer: [
    { label: "Home", href: "/customer", icon: Home },
    { label: "Nearby", href: "/customer/nearby", icon: MapPinned },
    { label: "Reels", href: "/customer/reels", icon: Clapperboard },
    { label: "Offers", href: "/customer/offers", icon: TicketPercent },
    { label: "Saved", href: "/customer/saved", icon: SavedIcon },
    { label: "Profile", href: "/customer/profile", icon: UserRound, desktopOnly: true },
  ],
};

export { initials } from "@/lib/utils";

function isActive(pathname: string, href: string, role: Role) {
  return href === ROLE_HOME[role] ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

// ----- Collapsible sidebar (spec 009 US4): remembered per device in localStorage -----

const SIDEBAR_KEY = "aaspass-sidebar";
const sidebarListeners = new Set<() => void>();

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false;
  }
}

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    sidebarListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function setCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "open");
  } catch {
    // Private mode: the choice just isn't remembered.
  }
  sidebarListeners.forEach((l) => l());
}

/** The server always renders the open sidebar; the saved choice applies right after hydration. */
function useSidebarCollapsed(): boolean {
  return useSyncExternalStore(subscribeSidebar, readCollapsed, () => false);
}

function PageTitle({ role }: { role: Role }) {
  const pathname = usePathname();
  const item = NAV[role].find((i) => isActive(pathname, i.href, role));
  if (!item) return null;
  return <p className="truncate font-heading text-lg font-bold">{item.label}</p>;
}

// usePathname() is request data on dynamic routes, so each nav renders inside <Suspense>;
// the fallback shows the same links without the "current page" highlight.
function SidebarNav({ role, collapsed }: { role: Role; collapsed: boolean }) {
  return <SidebarNavLinks role={role} pathname={usePathname()} collapsed={collapsed} />;
}

function SidebarNavLinks({ role, pathname, collapsed = false }: { role: Role; pathname: string; collapsed?: boolean }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV[role].map((item) => {
        const active = isActive(pathname, item.href, role);
        const Icon = item.icon;
        if (item.soon) {
          return (
            <span
              key={item.href}
              aria-disabled="true"
              title={collapsed ? `${item.label} (coming soon)` : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl text-sm font-medium text-muted-foreground/70",
                collapsed ? "justify-center px-0" : "px-3",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className={cn(collapsed && "sr-only")}>{item.label}</span>
              {!collapsed && (
                <Badge variant="outline" className="ml-auto text-[10px] font-semibold uppercase tracking-wide">
                  Soon
                </Badge>
              )}
            </span>
          );
        }
        const link = (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-xl text-sm font-medium transition-colors",
              collapsed ? "justify-center px-0" : "px-3",
              active
                ? "bg-secondary font-semibold text-secondary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className={cn("size-5 shrink-0", active && "text-primary")} aria-hidden="true" />
            <span className={cn(collapsed && "sr-only")}>{item.label}</span>
          </Link>
        );
        if (!collapsed) return link;
        return (
          <Tooltip key={item.href}>
            <TooltipTrigger render={link} />
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

function BottomNav({ role }: { role: Role }) {
  return <BottomNavLinks role={role} pathname={usePathname()} />;
}

function BottomNavLinks({ role, pathname }: { role: Role; pathname: string }) {
  // "Soon" items and desktop-only ones stay out of the phone bar so each tab is wide enough to tap.
  const items = NAV[role].filter((item) => !item.soon && !item.desktopOnly);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href, role);
          const content = (
            <>
              <Icon className={cn("size-5", active && "text-primary")} aria-hidden="true" />
              <span>{item.short ?? item.label}</span>
            </>
          );
          return (
            <li key={item.href}>
              {item.soon ? (
                <span
                  aria-disabled="true"
                  title="Coming soon"
                  className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground/50"
                >
                  {content}
                </span>
              ) : (
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                    active ? "font-semibold text-primary" : "text-muted-foreground",
                  )}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function UserMenu({ role }: { role: Role }) {
  const { user, loading, logout, loggingOut } = useUser();
  const router = useRouter();

  if (loading && !user) return <Skeleton className="size-10 rounded-full" />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" className="h-11 gap-2.5 rounded-full pl-1.5 pr-3" aria-label="Open account menu" />
        }
      >
        <UserAvatar name={user?.full_name} photoUrl={user?.photo_url} className="size-8" />
        <span className="hidden max-w-36 truncate text-sm font-semibold sm:inline">{user?.full_name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
            <span className="truncate text-sm font-semibold text-foreground">{user?.full_name}</span>
            <span className="truncate text-xs font-normal">{user?.email}</span>
            <Badge variant="secondary" className="mt-1.5 w-fit">
              {ROLE_LABEL[role]}
            </Badge>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-10" onClick={() => router.push(`${ROLE_HOME[role]}/profile`)}>
          <UserRound aria-hidden="true" /> Profile
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" className="min-h-10" disabled={loggingOut} onClick={() => void logout()}>
          <LogOut aria-hidden="true" /> {loggingOut ? "Logging out…" : "Log out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function LogoutButton({ collapsed }: { collapsed: boolean }) {
  const { logout, loggingOut } = useUser();
  return (
    <Button
      variant="ghost"
      className={cn("h-11 w-full gap-3 text-muted-foreground", collapsed ? "justify-center px-0" : "justify-start px-3")}
      disabled={loggingOut}
      onClick={() => void logout()}
      aria-label={collapsed ? "Log out" : undefined}
      title={collapsed ? "Log out" : undefined}
    >
      <LogOut className="size-5" aria-hidden="true" />
      {!collapsed && (loggingOut ? "Logging out…" : "Log out")}
    </Button>
  );
}

function Sidebar({ role }: { role: Role }) {
  const collapsed = useSidebarCollapsed();
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-sidebar py-5 transition-[width] duration-200 lg:flex",
        collapsed ? "w-[4.75rem] px-2.5" : "w-64 px-4",
      )}
      aria-label="Sidebar"
    >
      <div className={cn("flex items-center gap-2", collapsed ? "flex-col" : "justify-between pl-2")}>
        {collapsed ? (
          <Link href={ROLE_HOME[role]} aria-label="AasPass home" className="rounded-xl focus-visible:outline-2">
            <BrandMark />
          </Link>
        ) : (
          <Brand href={ROLE_HOME[role]} />
        )}
        <Button
          variant="ghost"
          size="icon"
          className="size-10 text-muted-foreground"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="size-5" aria-hidden="true" /> : <PanelLeftClose className="size-5" aria-hidden="true" />}
        </Button>
      </div>
      <div className="mt-6 flex-1 overflow-y-auto">
        <Suspense fallback={<SidebarNavLinks role={role} pathname="" collapsed={collapsed} />}>
          <SidebarNav role={role} collapsed={collapsed} />
        </Suspense>
      </div>
      <LogoutButton collapsed={collapsed} />
    </aside>
  );
}

export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  return (
    <UserProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        <Sidebar role={role} />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 h-16 px-2 pt-2 sm:px-4">
            <div className="relative flex h-13 items-center gap-2 rounded-full sm:gap-3 bg-nav pl-4 pr-2 shadow-[0_0.5rem_1.5rem_var(--nav-shadow)] backdrop-blur sm:pl-6">
            <Brand href={ROLE_HOME[role]} className="lg:hidden" />
            {role === "customer" ? (
              // Beside the logo on every customer page (spec 012); the page title would only repeat the heading.
              <Suspense fallback={null}>
                <HeaderSearch />
              </Suspense>
            ) : (
              <div className="hidden min-w-0 lg:block">
                <Suspense fallback={null}>
                  <PageTitle role={role} />
                </Suspense>
              </div>
            )}
            <div className={cn("flex items-center gap-1", role === "customer" ? "md:ml-auto" : "ml-auto")}>
              <InstallAppButton />
              <UserMenu role={role} />
            </div>
            </div>
          </header>
          <main
            id="main"
            className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-10 lg:pt-8"
          >
            {children}
          </main>
        </div>
      </div>
      <Suspense fallback={<BottomNavLinks role={role} pathname="" />}>
        <BottomNav role={role} />
      </Suspense>
      {role === "customer" && (
        <Suspense fallback={null}>
          <ChatLauncher />
        </Suspense>
      )}
    </UserProvider>
  );
}
