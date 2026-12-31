"use client";

import { LayoutList, ListChecks, Menu, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useCloseOnLeave } from "@/hooks/use-close-on-leave";
import { useWorkspaceQuery } from "@/hooks/use-governance-queries";
import { label } from "@/lib/format";
import { DEMO_ORG_NAME } from "@/lib/governance/demo";
import { useSessionStore } from "@/store/use-session-store";
import { useUiStore } from "@/store/use-ui-store";
import { Logo } from "./Logo";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "./ui/sheet";
import { UserMenu } from "./UserMenu";

const LINKS = [
  { href: "/", label: "Overview", Icon: LayoutList },
  { href: "/mitigations", label: "Mitigations", Icon: ListChecks },
];

type NavProps = { onNavigate?: () => void; collapsed?: boolean };

function NavLinks({ pathname, onNavigate, collapsed }: NavProps & { pathname: string | null }) {
  return (
    <ul className="flex flex-col gap-1">
      {LINKS.map(({ href, label: name, Icon }) => (
        <li key={href}>
          <Link
            href={href}
            onClick={onNavigate}
            aria-current={pathname === href ? "page" : undefined}
            title={collapsed ? name : undefined}
            className={`flex min-h-9 items-center gap-2 rounded-md px-3 font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-brand-soft aria-[current=page]:text-foreground pointer-coarse:min-h-11 ${collapsed ? "justify-center px-0" : ""}`}
          >
            <Icon aria-hidden className="size-4 shrink-0" />
            <span className={collapsed ? "sr-only" : ""}>{name}</span>
          </Link>
        </li>
      ))}
      <li className="mt-3">
        <Button asChild className="w-full" size={collapsed ? "icon" : "default"}>
          <Link
            href="/systems/new"
            onClick={onNavigate}
            title={collapsed ? "Register system" : undefined}
            aria-current={pathname === "/systems/new" ? "page" : undefined}
          >
            <Plus aria-hidden />
            <span className={collapsed ? "sr-only" : ""}>Register system</span>
          </Link>
        </Button>
      </li>
    </ul>
  );
}

// The pathname is only known at request time on dynamic routes.
function CurrentNavLinks(props: NavProps) {
  return <NavLinks pathname={usePathname()} {...props} />;
}

function Nav(props: NavProps) {
  return (
    <nav aria-label="Main">
      <Suspense fallback={<NavLinks pathname={null} {...props} />}>
        <CurrentNavLinks {...props} />
      </Suspense>
    </nav>
  );
}

// Organisation and persona come from the database, so they can change under us.
function useIdentity() {
  const { data } = useWorkspaceQuery();
  const { persona, signIn } = useSessionStore();

  // A reseed gives users new ids; match the stored persona again by role.
  useEffect(() => {
    if (!data || !persona) return;
    const current =
      data.users.find((user) => user.id === persona.id) ?? data.users.find((user) => user.role === persona.role);
    if (current && JSON.stringify(current) !== JSON.stringify(persona)) signIn(current, data.organization);
  }, [data, persona, signIn]);

  return { organization: data?.organization, users: data?.users ?? [] };
}

function Brand({ collapsed }: { collapsed?: boolean }) {
  const organization = useSessionStore((s) => s.organization);
  return (
    <div className={`flex items-center gap-2 px-1 ${collapsed ? "justify-center" : ""}`}>
      <Logo />
      <div className={collapsed ? "sr-only" : "min-w-0 leading-tight"}>
        <p className="font-semibold">AI Governance</p>
        <p className="truncate text-xs text-muted-foreground">{organization?.name ?? DEMO_ORG_NAME}</p>
      </div>
    </div>
  );
}

function PlanBadge() {
  const organization = useSessionStore((s) => s.organization);
  return organization ? (
    <Badge variant="secondary">{organization.plan === "PRO" ? "PRO" : label(organization.plan)}</Badge>
  ) : null;
}

const DESKTOP = "(min-width: 64rem)";

const menuButton = (
  <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
    <Menu aria-hidden />
  </Button>
);

function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useCloseOnLeave(close);

  // The sidebar replaces the menu on wide screens.
  useEffect(() => {
    const wide = window.matchMedia(DESKTOP);
    const onChange = () => wide.matches && setOpen(false);
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{menuButton}</SheetTrigger>
      <SheetContent side="left" className="w-72 overflow-y-auto p-3">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Main menu</SheetDescription>
        <Brand />
        <Nav onNavigate={close} />
      </SheetContent>
    </Sheet>
  );
}

// One scroll container serves every route, so start each new page at the top.
function ScrollReset({ target }: { target: React.RefObject<HTMLElement | null> }) {
  const pathname = usePathname();
  useEffect(() => {
    target.current?.scrollTo({ top: 0 });
  }, [pathname, target]);
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const main = useRef<HTMLElement>(null);
  const { _hasHydrated, hasSignedInOnce } = useSessionStore();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const { organization, users } = useIdentity();

  // The inline script covers full page loads; this covers moves within the app.
  useEffect(() => {
    if (_hasHydrated && !hasSignedInOnce) router.replace("/login");
  }, [_hasHydrated, hasSignedInOnce, router]);

  return (
    <div className="flex h-dvh w-full overflow-hidden">
      <a
        href="#content"
        className="sr-only z-10 rounded-md bg-card px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <aside
        className={`hidden shrink-0 flex-col gap-5 overflow-y-auto border-r bg-card p-3 lg:flex ${collapsed ? "w-16" : "w-64"}`}
      >
        <Brand collapsed={collapsed} />
        <Nav collapsed={collapsed} />
        <div className={`mt-auto ${collapsed ? "flex justify-center" : ""}`}>
          {/* These menus read the pathname, which needs a boundary on dynamic routes. */}
          <Suspense>
            <UserMenu users={users} variant={collapsed ? "avatar" : "full"} />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-3 lg:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {/* usePathname inside needs a boundary on dynamic routes. */}
            <Suspense fallback={menuButton}>
              <MobileMenu />
            </Suspense>
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:inline-flex"
              onClick={toggleSidebar}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
            </Button>
            <p className="min-w-0 truncate font-medium">{organization?.name ?? DEMO_ORG_NAME}</p>
            <PlanBadge />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Suspense fallback={<span className="size-9" />}>
              <ThemeSwitcher />
              <UserMenu users={users} variant="avatar" />
            </Suspense>
          </div>
        </header>
        <Suspense>
          <ScrollReset target={main} />
        </Suspense>
        <main ref={main} id="content" tabIndex={-1} className="relative min-h-0 flex-1 overflow-y-auto [container-type:size]">
          <div className="mx-auto w-full max-w-7xl p-4 lg:p-6">{children}</div>
        </main>
        <footer className="shrink-0 border-t px-4 py-1.5 text-xs text-muted-foreground lg:px-6">
          Public demo. Signing in only picks a persona, so do not enter real or personal data.
        </footer>
      </div>
    </div>
  );
}
