import { Link } from "@tanstack/react-router";

import { LogoMark } from "@/components/logo";
import { SITE } from "@/lib/site";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#how-it-works", label: "How it works", external: true },
      { href: "/#features", label: "Features", external: true },
      { href: "/#modes", label: "Reply modes", external: true },
      { href: "/#inbox", label: "Inbox preview", external: true },
      { href: "/#faq", label: "FAQ", external: true },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/how-it-works", label: "Linking guide", external: false },
      { href: "/security", label: "Security", external: false },
      { href: "/privacy", label: "Privacy policy", external: false },
      { href: "/terms", label: "Terms of service", external: false },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary/40">
      <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          <div className="max-w-xs">
            <Link to="/" className="inline-flex items-center gap-2">
              <LogoMark className="size-6" />
              <span className="font-display text-[1.1rem] font-bold lowercase leading-none tracking-[-0.03em] text-foreground">
                relay
              </span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              An AI assistant and shared inbox for your existing WhatsApp number. Reply faster from
              your real catalog, take orders or bookings, and hand sensitive chats to your team.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-semibold text-foreground">{col.title}</p>
              <ul className="mt-4 grid gap-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a
                        href={link.href}
                        className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        to={link.href}
                        className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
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
            <p className="text-sm font-semibold text-foreground">Support</p>
            <a
              href={`mailto:${SITE.email}`}
              className="mt-4 inline-block text-sm font-medium text-foreground underline-offset-4 hover:underline"
            >
              {SITE.email}
            </a>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Questions about linking your number, privacy, or setup go to a real person.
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
