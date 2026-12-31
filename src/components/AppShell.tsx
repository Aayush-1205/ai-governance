"use client";

import { LayoutList, ListChecks, Menu, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useCloseOnLeave } from "@/src/hooks/use-close-on-leave";
import { DEMO_ORG_NAME } from "@/src/lib/governance/demo";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "./ui/sheet";

const LINKS = [
  { href: "/", label: "Overview", Icon: LayoutList },
  { href: "/mitigations", label: "Mitigations", Icon: ListChecks },
];

function NavLinks({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {LINKS.map(({ href, label, Icon }) => (
        <li key={href}>
          <Link
            href={href}
            onClick={onNavigate}
            aria-current={pathname === href ? "page" : undefined}
            className="flex min-h-9 items-center gap-2 rounded-md px-3 font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-brand-soft aria-[current=page]:text-foreground pointer-coarse:min-h-11"
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </Link>
        </li>
      ))}
      <li className="mt-3">
        <Button asChild className="w-full">
          <Link
            href="/systems/new"
            onClick={onNavigate}
            aria-current={pathname === "/systems/new" ? "page" : undefined}
          >
            <Plus aria-hidden />
            Register system
          </Link>
        </Button>
      </li>
    </ul>
  );
}

// The pathname is only known at request time on dynamic routes.
function CurrentNavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return <NavLinks pathname={usePathname()} onNavigate={onNavigate} />;
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main">
      <Suspense fallback={<NavLinks pathname={null} onNavigate={onNavigate} />}>
        <CurrentNavLinks onNavigate={onNavigate} />
      </Suspense>
    </nav>
  );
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
      <SheetContent side="left" className="w-64 p-3">
        <SheetTitle className="px-3 pt-2">AI Governance</SheetTitle>
        <SheetDescription className="sr-only">Main menu</SheetDescription>
        <Nav onNavigate={close} />
      </SheetContent>
    </Sheet>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only z-10 rounded-md bg-card px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen flex-col gap-6 border-r bg-card p-3 lg:flex">
        <p className="px-3 pt-2 text-base font-semibold">AI Governance</p>
        <Nav />
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between gap-3 border-b bg-card px-4 py-2 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            {/* usePathname inside needs a boundary on dynamic routes. */}
            <Suspense fallback={menuButton}>
              <MobileMenu />
            </Suspense>
            <p className="min-w-0 leading-tight font-medium">{DEMO_ORG_NAME}</p>
          </div>
          <ThemeSwitcher />
        </header>
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 p-4 lg:p-8">
          {children}
        </main>
        <footer className="border-t px-4 py-3 text-xs text-muted-foreground lg:px-8">
          Public demo workspace. There is no sign-in, so do not enter real or personal data.
        </footer>
      </div>
    </div>
  );
}
