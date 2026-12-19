import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";

const LINKS = [
  { href: "/#features", label: "Awesome features", external: true },
  { href: "/#modes", label: "Reply modes", external: true },
  { href: "/#inbox", label: "Live inbox", external: true },
  { href: "/how-it-works", label: "How it works", external: false },
  { href: "/security", label: "Security", external: false },
  { href: "/privacy", label: "Privacy policy", external: false },
  { href: "/terms", label: "Terms of service", external: false },
];

const LINK_CLASS = "text-sm font-medium text-foreground/75 transition-colors hover:text-primary";

export function SiteFooter() {
  return (
    <footer className="site-violet border-t border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 pb-8 pt-12 sm:px-8">
        <div className="flex flex-col items-center gap-7 text-center">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <span className="font-display text-[1.35rem] font-bold lowercase leading-none tracking-[-0.03em] text-foreground">
              relay
            </span>
          </Link>

          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            AI customer care agent and shared team inbox for businesses on WhatsApp—grounded in your
            catalog, hours, and escalation guardrails.
          </p>

          <nav aria-label="Footer">
            <ul className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3">
              {LINKS.map((link) => (
                <li key={link.href}>
                  {link.external ? (
                    <a href={link.href} className={LINK_CLASS}>
                      {link.label}
                    </a>
                  ) : (
                    <Link to={link.href} className={LINK_CLASS}>
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <a
              href={`mailto:${SITE.email}`}
              className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              {SITE.email}
            </a>
            <Button
              asChild
              size="sm"
              className="rounded-full bg-primary px-5 text-primary-foreground hover:bg-primary/90"
            >
              <Link to="/auth">
                Open relay
                <ArrowRight className="ml-1.5 size-3.5" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums">
            © {new Date().getFullYear()} {SITE.company.legalName}. All rights reserved.
          </p>
          <p className="max-w-xl leading-relaxed sm:text-right">
            relay is an independent product, not affiliated with, endorsed by, or sponsored by
            WhatsApp LLC or Meta Platforms, Inc.
          </p>
        </div>
      </div>
    </footer>
  );
}
