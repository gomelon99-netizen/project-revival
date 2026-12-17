import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { NAV_LINKS } from "@/lib/site";

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
        <Link to="/" aria-label="relay home" className="shrink-0 whitespace-nowrap">
          <Logo />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              {link.label}
            </a>
          ))}
          <Link
            to="/auth"
            className="whitespace-nowrap shrink-0 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            Sign in
          </Link>
        </nav>

        <div className="hidden items-center shrink-0 md:flex">
          <Button
            asChild
            className="h-9 whitespace-nowrap shrink-0 rounded-lg px-4 text-sm font-medium"
          >
            <Link to="/auth">Connect WhatsApp</Link>
          </Button>
        </div>

        <button
          type="button"
          className="grid size-10 place-items-center rounded-lg text-foreground md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-background md:hidden">
          <nav aria-label="Mobile" className="mx-auto flex max-w-md flex-col px-6 pb-10 pt-4">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border-b border-border py-4 text-base font-medium text-foreground"
              >
                {link.label}
              </a>
            ))}
            <div className="mt-8 grid gap-3">
              <Button asChild size="lg" className="h-11 rounded-lg">
                <Link to="/auth">Connect WhatsApp</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11 rounded-lg">
                <Link to="/auth">Sign in</Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
