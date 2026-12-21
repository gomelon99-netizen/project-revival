import { Link } from "@tanstack/react-router";

import { LogoMark } from "@/components/logo";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { SITE } from "@/lib/site";

type FooterLink =
  | { hash: string; label: string }
  | {
      to: "/store" | "/developer" | "/how-it-works" | "/security" | "/privacy" | "/terms";
      label: string;
    };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { hash: "how-it-works", label: "How it works" },
      { hash: "features", label: "Features" },
      { hash: "modes", label: "Reply modes" },
      { hash: "inbox", label: "Inbox preview" },
      { to: "/store", label: "Commerce" },
      { to: "/developer", label: "Developers" },
      { hash: "faq", label: "FAQ" },
    ],
  },
  {
    title: "Trust",
    links: [
      { to: "/how-it-works", label: "Linking guide" },
      { to: "/security", label: "Security" },
      { to: "/privacy", label: "Privacy policy" },
      { to: "/terms", label: "Terms of service" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="overflow-x-clip border-t border-border bg-secondary/40">
      <Reveal variant="up" className="mx-auto w-full max-w-6xl px-5 pb-10 pt-14 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          <div className="max-w-xs">
            <Link to="/" className="inline-flex items-center gap-2">
              <LogoMark className="size-6" />
              <span className="font-script text-[1.4rem] leading-none text-foreground">Relay</span>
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
                  <li key={"to" in link ? link.to : link.hash}>
                    {"to" in link ? (
                      <Link
                        to={link.to}
                        className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <Link
                        to="/"
                        hash={link.hash}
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
            <ul className="mt-4 grid gap-2.5">
              <li>
                <Link
                  to="/help"
                  className="text-sm font-medium text-foreground underline-offset-4 transition-colors hover:underline"
                >
                  Help &amp; FAQ
                </Link>
              </li>
              <li>
                <a
                  href={`mailto:${SITE.email}`}
                  className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  {SITE.email}
                </a>
              </li>
            </ul>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Browse step-by-step answers or email our team directly for help with setup.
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
      </Reveal>
    </footer>
  );
}
