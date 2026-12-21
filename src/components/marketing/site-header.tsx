import { Link, useRouterState } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type HeaderNavItem =
  | { kind: "hash"; hash: string; label: string }
  | { kind: "route"; to: "/store" | "/developer"; label: string };

const NAV_LINKS: HeaderNavItem[] = [
  { kind: "hash", hash: "how-it-works", label: "How it works" },
  { kind: "hash", hash: "features", label: "Features" },
  { kind: "hash", hash: "modes", label: "Modes" },
  { kind: "hash", hash: "inbox", label: "Inbox" },
  { kind: "route", to: "/store", label: "Commerce" },
  { kind: "route", to: "/developer", label: "Developer" },
];

const SECONDARY_MOBILE_LINKS: {
  to: "/how-it-works" | "/help" | "/security";
  label: string;
}[] = [
  { to: "/how-it-works", label: "Linking guide" },
  { to: "/help", label: "Help & FAQ" },
  { to: "/security", label: "Security" },
];

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    if (!mobileOpen)
      return () => {
        document.body.style.overflow = "";
      };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          to="/"
          aria-label="relay home"
          onClick={() => setMobileOpen(false)}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap"
        >
          <LogoMark className="size-7" />
          <span className="font-script text-[1.45rem] leading-none text-foreground">Relay</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center lg:flex lg:gap-6 xl:gap-7">
          {NAV_LINKS.map((item) =>
            item.kind === "route" ? (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "whitespace-nowrap text-[14px] font-medium transition-colors hover:text-foreground",
                  pathname === item.to ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.label}
              </Link>
            ) : (
              <Link
                key={item.hash}
                to="/"
                hash={item.hash}
                className="whitespace-nowrap text-[14px] font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <div className="hidden shrink-0 items-center lg:flex">
          <Button
            asChild
            size="sm"
            className="h-9 whitespace-nowrap rounded-full bg-foreground px-5 text-[13.5px] font-medium text-background hover:bg-foreground/90"
          >
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>

        <button
          type="button"
          className="grid size-9 place-items-center rounded-full border border-border text-foreground transition-colors hover:border-foreground/50 lg:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-background lg:hidden">
          <nav aria-label="Mobile" className="mx-auto flex max-w-lg flex-col px-6 pb-10 pt-3">
            {NAV_LINKS.map((item) =>
              item.kind === "route" ? (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "border-b border-border py-3.5 text-[15.5px] font-medium transition-colors",
                    pathname === item.to ? "text-primary" : "text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              ) : (
                <Link
                  key={item.hash}
                  to="/"
                  hash={item.hash}
                  onClick={() => setMobileOpen(false)}
                  className="border-b border-border py-3.5 text-[15.5px] font-medium text-foreground"
                >
                  {item.label}
                </Link>
              ),
            )}

            <div className="mt-4 grid grid-cols-3 gap-2 pt-2">
              {SECONDARY_MOBILE_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-lg border border-border px-3 py-2 text-center text-xs font-medium transition-colors hover:border-foreground/40",
                    pathname === item.to
                      ? "border-foreground bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="mt-7">
              <Button
                asChild
                size="lg"
                className="h-11 w-full rounded-full bg-foreground text-background hover:bg-foreground/90"
              >
                <Link to="/auth" onClick={() => setMobileOpen(false)}>
                  Sign in
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
