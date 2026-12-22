import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";

import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Security — relay" },
      {
        name: "description",
        content:
          "A clear look at how relay keeps your WhatsApp conversations private and puts you in control of what gets sent.",
      },
      { property: "og:title", content: "Security — relay" },
      {
        property: "og:description",
        content: "Private conversations, clear permissions and human control when it matters.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SecurityPage,
});

const PROMISES = [
  {
    n: "01",
    title: "Your conversations stay private",
    text: "Only people signed in to your account can open your inbox. Database row-level security isolates every account’s messages, contacts, and settings.",
  },
  {
    n: "02",
    title: "Credentials never touch the browser",
    text: "Your WhatsApp session keys are stored encrypted with AES-256-GCM on the always-on link service—never in the database, browser storage, or logs.",
  },
  {
    n: "03",
    title: "You set the action boundaries",
    text: "Choose what relay may answer, what requires verified business facts, and what always needs your approval—account-wide or chat by chat.",
  },
  {
    n: "04",
    title: "A person stays in charge",
    text: "Copilot and Hybrid drafts stay visible before anything is sent. Complaints, refunds, discounts, and uncertain replies stop automation automatically.",
  },
];

function SecurityPage() {
  return (
    <div className="site-violet flex min-h-dvh flex-col overflow-x-clip bg-background">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-5 pb-14 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
            <p className="text-sm font-medium text-foreground">Security</p>
            <h1 className="mt-4 max-w-3xl text-balance text-[1.7rem] font-semibold leading-[1.2] tracking-[-0.03em] text-foreground sm:text-[2.1rem]">
              A private inbox, with <span className="title-accent">you in control</span>.
            </h1>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
              relay helps you reply faster without handing your customer relationships to a black
              box. You decide who can see the inbox, what can be sent and when a conversation needs
              a person.
            </p>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="grid divide-y divide-border border-y border-border md:grid-cols-2 md:divide-y-0">
            {PROMISES.map((promise, idx) => (
              <article
                key={promise.title}
                className={`py-8 ${idx % 2 === 0 ? "md:pr-10" : "md:border-l md:border-border md:pl-10"} ${idx >= 2 ? "md:border-t md:border-border" : ""}`}
              >
                <span className="font-mono text-xs tabular-nums text-foreground">{promise.n}</span>
                <h2 className="mt-3 text-[1.25rem] font-semibold leading-snug tracking-[-0.02em] text-foreground">
                  {promise.title}
                </h2>
                <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
                  {promise.text}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-secondary">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <p className="text-sm font-medium text-foreground">Human oversight</p>
              <h2 className="mt-3 max-w-md text-[1.35rem] font-semibold leading-tight tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
                Good automation knows when to stop.
              </h2>
            </div>
            <div className="grid gap-5 text-[16px] leading-[1.75] text-muted-foreground">
              <p>
                Relay is designed to keep ordinary conversations moving and make unusual ones
                visible. If a customer is upset, the answer is unclear or the action is sensitive,
                you can require a human reply.
              </p>
              <p>
                No automated reply is a guarantee of truth. Keep your business details current, set
                sensible permissions and review anything that could affect a customer’s money or
                trust.
              </p>
              <ul className="grid gap-3 text-[15.5px] text-foreground">
                {[
                  "You can disconnect your WhatsApp at any time.",
                  "You can change permissions whenever your business changes.",
                  "You can delete conversations and close your account.",
                  "You can report a concern directly to our team.",
                ].map((item) => (
                  <li key={item} className="flex gap-3">
                    <ShieldCheck className="mt-[0.25em] size-4 shrink-0 text-foreground" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-border bg-card p-7 sm:p-9 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-[1.4rem] font-semibold tracking-[-0.02em] text-foreground">
                Want the practical version?
              </h2>
              <p className="mt-2 text-[15px] text-muted-foreground">
                See what you set up, what relay handles and where you stay in charge.
              </p>
            </div>
            <Button
              asChild
              className="h-11 shrink-0 rounded-full bg-foreground px-6 text-background hover:bg-foreground/90"
            >
              <Link to="/how-it-works">
                How it works <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <p className="mt-8 text-sm text-muted-foreground">
            Found a concern? Contact{" "}
            <a
              href={`mailto:${SITE.legalEmail}`}
              className="font-medium text-foreground underline underline-offset-4 hover:opacity-75"
            >
              {SITE.legalEmail}
            </a>
            .
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
