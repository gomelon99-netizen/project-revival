import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, Menu, User, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DropdownItem {
  label: string;
  description: string;
  href: string;
  isRoute?: boolean;
}

const PRODUCT_ITEMS: DropdownItem[] = [
  {
    label: "Live Team Inbox",
    description: "Inspect conversations, AI recaps & approval cards",
    href: "/#inbox",
  },
  {
    label: "How Linking Works",
    description: "Pair your WhatsApp number via QR in two minutes",
    href: "/how-it-works",
    isRoute: true,
  },
  {
    label: "Security Architecture",
    description: "AES-256-GCM encryption, signed tickets & rate limits",
    href: "/security",
    isRoute: true,
  },
];

const FEATURE_ITEMS: DropdownItem[] = [
  {
    label: "Awesome Features",
    description: "Website import, catalog lookups & 6 voice tones",
    href: "/#features",
  },
  {
    label: "Business Knowledge",
    description: "Products, stock, branches, hours & policies",
    href: "/#knowledge",
  },
  {
    label: "Permissions & Routing",
    description: "7 action guardrails, escalations & quiet follow-ups",
    href: "/#workflows",
  },
];

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<"product" | "features" | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-[4.5rem] w-full max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        {/* Stacked brand lockup inspired by Iteck header */}
        <Link
          to="/"
          aria-label="relay home"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
        >
          <LogoMark className="size-8" />
          <span className="flex flex-col">
            <span className="font-display text-[1.2rem] font-bold lowercase leading-none tracking-[-0.03em] text-foreground">
              relay
            </span>
            <span className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              WhatsApp AI Agent
            </span>
          </span>
        </Link>

        {/* Centered Navigation */}
        <nav
          ref={navRef}
          aria-label="Primary"
          className="relative hidden items-center gap-7 md:flex"
        >
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === "product" ? null : "product"))}
              aria-expanded={openMenu === "product"}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-[13.5px] font-semibold text-foreground transition-colors hover:text-foreground/70"
            >
              Product
              <ChevronDown
                className={cn(
                  "size-3.5 text-muted-foreground transition-transform",
                  openMenu === "product" && "rotate-180 text-foreground",
                )}
              />
            </button>
            {openMenu === "product" && (
              <div className="absolute left-0 top-full mt-3 w-72 rounded-2xl border border-border bg-card p-2 shadow-[var(--shadow-lift)]">
                {PRODUCT_ITEMS.map((item) =>
                  item.isRoute ? (
                    <Link
                      key={item.href}
                      to={item.href}
                      onClick={() => setOpenMenu(null)}
                      className="block rounded-xl px-3.5 py-2.5 transition-colors hover:bg-secondary"
                    >
                      <span className="block text-sm font-semibold text-foreground">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {item.description}
                      </span>
                    </Link>
                  ) : (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className="block rounded-xl px-3.5 py-2.5 transition-colors hover:bg-secondary"
                    >
                      <span className="block text-sm font-semibold text-foreground">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {item.description}
                      </span>
                    </a>
                  ),
                )}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === "features" ? null : "features"))}
              aria-expanded={openMenu === "features"}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-[13.5px] font-semibold text-foreground transition-colors hover:text-foreground/70"
            >
              Features
              <ChevronDown
                className={cn(
                  "size-3.5 text-muted-foreground transition-transform",
                  openMenu === "features" && "rotate-180 text-foreground",
                )}
              />
            </button>
            {openMenu === "features" && (
              <div className="absolute left-0 top-full mt-3 w-72 rounded-2xl border border-border bg-card p-2 shadow-[var(--shadow-lift)]">
                {FEATURE_ITEMS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpenMenu(null)}
                    className="block rounded-xl px-3.5 py-2.5 transition-colors hover:bg-secondary"
                  >
                    <span className="block text-sm font-semibold text-foreground">
                      {item.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {item.description}
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>

          <a
            href="/#modes"
            className="relative inline-flex items-center whitespace-nowrap text-[13.5px] font-semibold text-foreground transition-colors hover:text-foreground/70"
          >
            Reply Modes
            <span className="absolute -right-5 -top-3.5 rounded border border-border bg-secondary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-foreground">
              3 Modes
            </span>
          </a>

          <Link
            to="/security"
            className="whitespace-nowrap text-[13.5px] font-semibold text-foreground transition-colors hover:text-foreground/70"
          >
            Security
          </Link>

          <a
            href="/#faq"
            className="whitespace-nowrap text-[13.5px] font-semibold text-foreground transition-colors hover:text-foreground/70"
          >
            FAQ
          </a>
        </nav>

        {/* Right circular user icon + pill outlined CTA */}
        <div className="hidden shrink-0 items-center gap-3 md:flex">
          <Link
            to="/auth"
            aria-label="Sign in to relay"
            title="Sign in"
            className="grid size-10 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-foreground hover:bg-secondary"
          >
            <User className="size-4" />
          </Link>
          <Button
            asChild
            variant="outline"
            className="h-10 rounded-full border-border bg-background px-5 text-[13.5px] font-semibold text-foreground shadow-none transition-all hover:border-foreground hover:bg-foreground hover:text-background"
          >
            <Link to="/auth">
              Open relay
              <ArrowRight className="ml-1.5 size-3.5" />
            </Link>
          </Button>
        </div>

        <button
          type="button"
          className="grid size-10 place-items-center rounded-full border border-border text-foreground md:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-x-0 top-[4.5rem] bottom-0 z-40 overflow-y-auto bg-background md:hidden">
          <nav aria-label="Mobile" className="mx-auto flex max-w-md flex-col px-6 pb-10 pt-4">
            <Link
              to="/how-it-works"
              onClick={() => setMobileOpen(false)}
              className="border-b border-border py-4 text-base font-medium text-foreground"
            >
              How it works
            </Link>
            <a
              href="/#features"
              onClick={() => setMobileOpen(false)}
              className="border-b border-border py-4 text-base font-medium text-foreground"
            >
              Awesome features
            </a>
            <a
              href="/#modes"
              onClick={() => setMobileOpen(false)}
              className="border-b border-border py-4 text-base font-medium text-foreground"
            >
              Reply modes
            </a>
            <a
              href="/#inbox"
              onClick={() => setMobileOpen(false)}
              className="border-b border-border py-4 text-base font-medium text-foreground"
            >
              Live inbox preview
            </a>
            <Link
              to="/security"
              onClick={() => setMobileOpen(false)}
              className="border-b border-border py-4 text-base font-medium text-foreground"
            >
              Security
            </Link>
            <a
              href="/#faq"
              onClick={() => setMobileOpen(false)}
              className="border-b border-border py-4 text-base font-medium text-foreground"
            >
              FAQ
            </a>
            <div className="mt-8 grid gap-3">
              <Button
                asChild
                size="lg"
                className="h-11 rounded-full bg-foreground text-background hover:bg-foreground/90"
              >
                <Link to="/auth">Open relay</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11 rounded-full">
                <Link to="/auth">Sign in</Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
