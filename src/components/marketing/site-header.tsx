import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#modes", label: "Modes" },
  { href: "/#inbox", label: "Inbox" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link
          to="/"
          aria-label="relay home"
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap"
        >
          <LogoMark className="size-7" />
          <span className="font-display text-[1.15rem] font-bold lowercase leading-none tracking-[-0.03em] text-foreground">
            relay
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-[14px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center md:flex">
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
          className="grid size-9 place-items-center rounded-full border border-border text-foreground md:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-background md:hidden">
          <nav aria-label="Mobile" className="mx-auto flex max-w-md flex-col px-6 pb-10 pt-4">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="border-b border-border py-4 text-base font-medium text-foreground"
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/security"
              onClick={() => setMobileOpen(false)}
              className="border-b border-border py-4 text-base font-medium text-foreground"
            >
              Security
            </Link>
            <div className="mt-8">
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
