import { Link } from "@tanstack/react-router";

import { Logo } from "@/components/logo";
import { SITE } from "@/lib/site";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/how-it-works", label: "How it works", external: false },
      { href: "/#modes", label: "Reply modes", external: true },
      { href: "/#inbox", label: "The inbox", external: true },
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
    <footer className="border-t border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Shared WhatsApp inbox and controlled reply automation for teams that sell in chat.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-medium text-muted-foreground">{col.title}</p>
              <ul className="mt-4 grid gap-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a
                        href={link.href}
                        className="text-sm text-foreground/80 underline-offset-4 hover:text-foreground hover:underline"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        to={link.href}
                        className="text-sm text-foreground/80 underline-offset-4 hover:text-foreground hover:underline"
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
            <p className="text-xs font-medium text-muted-foreground">Contact</p>
            <a
              href={`mailto:${SITE.email}`}
              className="mt-4 inline-block text-sm font-medium text-foreground underline-offset-4 hover:underline"
            >
              {SITE.email}
            </a>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Questions about linking, data, or your account go to a real person.
            </p>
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
