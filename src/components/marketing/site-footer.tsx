import { Link } from "@tanstack/react-router";
import { LogoMark } from "@/components/logo";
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

const LINK_CLASS = "text-[13px] font-bold text-foreground transition-colors hover:text-primary";

export function SiteFooter() {
  return (
    <footer className="site-violet bg-sv-lav">
      <div className="mx-auto w-full max-w-6xl px-5 pb-8 pt-10 sm:px-8">
        <div className="flex flex-col items-center gap-6 lg:flex-row lg:justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <span className="font-display text-[1.35rem] font-bold lowercase leading-none tracking-[-0.03em] text-foreground">
              relay
            </span>
          </Link>

          <nav aria-label="Footer">
            <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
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
        </div>

        <div className="mt-8 border-t border-sv-lav-deep pt-6 text-center text-xs leading-relaxed text-muted-foreground">
          <p className="tabular-nums">
            © {new Date().getFullYear()} {SITE.company.legalName}. All rights reserved.{" "}
            <a
              href={`mailto:${SITE.email}`}
              className="font-bold text-foreground underline-offset-4 hover:text-primary hover:underline"
            >
              {SITE.email}
            </a>
          </p>
          <p className="mx-auto mt-2 max-w-xl">
            relay is an independent product, not affiliated with, endorsed by, or sponsored by
            WhatsApp LLC or Meta Platforms, Inc.
          </p>
        </div>
      </div>
    </footer>
  );
}
