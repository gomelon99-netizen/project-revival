import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#features", label: "Awesome features", external: true },
      { href: "/#modes", label: "Reply modes", external: true },
      { href: "/#inbox", label: "Live inbox", external: true },
      { href: "/how-it-works", label: "How it works", external: false },
      { href: "/#faq", label: "FAQ", external: true },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/security", label: "Security", external: false },
      { href: "/privacy", label: "Privacy policy", external: false },
      { href: "/terms", label: "Terms of service", external: false },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary/45">
      <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1.25fr]">
          <div className="max-w-xs">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <LogoMark className="size-7" />
              <span className="flex flex-col">
                <span className="font-display text-[1.15rem] font-bold lowercase leading-none tracking-[-0.03em] text-foreground">
                  relay
                </span>
                <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  WhatsApp AI Agent
                </span>
              </span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              AI customer care agent and shared team inbox for businesses on WhatsApp—grounded in
              your catalog, hours, and escalation guardrails.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {col.title}
              </p>
              <ul className="mt-4 grid gap-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a
                        href={link.href}
                        className="text-sm text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        to={link.href}
                        className="text-sm text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Get started
            </p>
            <a
              href={`mailto:${SITE.email}`}
              className="mt-4 inline-block text-sm font-semibold text-foreground underline-offset-4 hover:underline"
            >
              {SITE.email}
            </a>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Questions about linking, data, or permissions go to a real person.
            </p>
            <Button
              asChild
              size="sm"
              className="mt-4 rounded-full bg-foreground px-5 text-background hover:bg-foreground/90"
            >
              <Link to="/auth">
                Open relay
                <ArrowRight className="ml-1.5 size-3.5" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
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
