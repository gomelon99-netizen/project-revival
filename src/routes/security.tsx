import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, KeyRound, Lock, Radio, ShieldCheck, Users } from "lucide-react";

import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Security — how relay protects your WhatsApp" },
      {
        name: "description",
        content:
          "How relay protects your account: encrypted WhatsApp logins, signed short-lived requests, row-level database rules, media limits and the honest limits of linked-device WhatsApp.",
      },
      { property: "og:title", content: "Security — how relay protects your WhatsApp" },
      {
        property: "og:description",
        content:
          "Encrypted WhatsApp logins, signed short-lived requests, row-level database rules and the honest limits of linked-device WhatsApp.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SecurityPage,
});

/* ------------------------------------------------------------------ */

function Section({
  id,
  n,
  label,
  title,
  children,
}: {
  id: string;
  n: string;
  label: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 border-t border-border py-14 first:border-t-0 first:pt-0"
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-baseline gap-4">
            <span className="font-sans text-[12px] tabular-nums text-muted-foreground">{n}</span>
            <p className="text-sm text-muted-foreground">{label}</p>
          </div>
          <h2 className="mt-3 text-[1.6rem] font-medium leading-snug tracking-[-0.02em] text-foreground sm:text-[1.9rem]">
            {title}
          </h2>
        </div>
        <div className="grid gap-5 text-[16.5px] leading-[1.75] text-muted-foreground">
          {children}
        </div>
      </div>
    </section>
  );
}

const FLOW = [
  {
    icon: Users,
    title: "Your browser",
    text: "Signed in with Supabase auth. Reads only its own rows.",
  },
  {
    icon: ShieldCheck,
    title: "relay app",
    text: "Signs a one-hour ticket for your session. Stores chats in your database.",
  },
  {
    icon: Lock,
    title: "Link service",
    text: "Keeps the WhatsApp login, encrypted. Talks to WhatsApp and reports back, signed.",
  },
  {
    icon: Radio,
    title: "WhatsApp",
    text: "Your number, as a linked device. Your phone stays in charge.",
  },
];

function SecurityPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-14 sm:px-8 sm:pb-16 sm:pt-20">
            <p className="text-sm font-medium text-primary">Security</p>
            <h1 className="mt-4 max-w-3xl text-[2.1rem] font-medium leading-[1.1] tracking-[-0.03em] text-foreground sm:text-[2.75rem]">
              Your chats are yours. The design starts there.
            </h1>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
              relay has to hold something valuable: a live connection to your WhatsApp. These are
              the choices we made about where it lives, who can use it and what happens when
              something goes wrong.
            </p>
          </div>
        </section>

        <div className="mx-auto grid w-full max-w-6xl gap-0 px-5 py-16 sm:px-8 lg:py-20">
          <Section id="flow" n="01" label="The picture" title="How a message travels">
            <p>
              relay is made of three parts: the website you use, the app behind it and a separate
              link service that stays connected to WhatsApp. They never share secrets with each
              other except through one key that we hold.
            </p>
            <div className="not-prose grid gap-3 sm:grid-cols-4">
              {FLOW.map((f, i) => (
                <div
                  key={f.title}
                  className="relative rounded-2xl border border-border bg-card p-4"
                >
                  <span className="font-sans text-[11px] tabular-nums text-muted-foreground">
                    0{i + 1}
                  </span>
                  <f.icon className="mt-3 size-5 text-primary" />
                  <p className="mt-3 text-[14px] font-medium text-foreground">{f.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{f.text}</p>
                </div>
              ))}
            </div>
          </Section>

          <Section
            id="login"
            n="02"
            label="Your WhatsApp login"
            title="It never leaves the link service"
          >
            <p>
              A linked-device login is what lets relay read and send your messages. We treat it as
              the most sensitive thing in the system.
            </p>
            <ul className="grid gap-3">
              {[
                "It is encrypted with AES-256-GCM, using a key derived per account from a master key held by the link service (HKDF-SHA256).",
                "It is stored on the link service’s disk only. It is never written to the database, never sent to your browser and never written to logs.",
                "Disconnecting deletes it, and the link service cannot use it afterwards.",
                "Sending is limited to 20 messages a minute per number. There is no bulk sending.",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <KeyRound className="mt-[0.3em] size-4 shrink-0 text-primary" />
                  <span className="text-[15.5px] text-foreground">{t}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section
            id="signed"
            n="03"
            label="Requests"
            title="Every request is signed and short-lived"
          >
            <p>
              The app and the link service do not trust each other by default. The app signs a
              ticket for a signed-in user, which is valid for one hour and can only be used for that
              person’s own link. The link service accepts data from the app only if it carries a
              matching HMAC-SHA256 signature, compared in constant time, with a timestamp no more
              than five minutes old.
            </p>
            <p>
              That means a leaked URL, a copied request or an old ticket stops working quickly.
              Replies sent for an absent user, such as AI drafts and follow-ups, are signed by the
              app the same way and are attempted once only, so they never send twice.
            </p>
          </Section>

          <Section id="data" n="04" label="Your data" title="Your rows are your rows">
            <p>
              Your chats live in your own Supabase project, not a shared pool. Database rules
              (row-level security) limit each signed-in account to its own conversations, messages
              and settings. The browser can read those rows, and the only thing it may change
              directly is an unread count.
            </p>
            <p>
              Incoming WhatsApp data is written by a single signed route using database functions
              that make saving idempotent, so reconnects and history syncs never duplicate a
              message.
            </p>
          </Section>

          <Section id="media" n="05" label="Media" title="Limits that stop bad things arriving">
            <p>
              Media sent from the inbox is validated by type and capped at 6 MB, with an 8 MB guard
              on the request itself. Images, voice notes and documents are stored as you send them.
              Small incoming media is shown as a preview; larger items stay as a message label, so
              the inbox never loads a file it cannot handle.
            </p>
          </Section>

          <Section id="honest" n="06" label="The limits" title="What we can't promise">
            <p>
              We would rather be straight with you than pretend. These are the real limits of the
              design.
            </p>
            <ul className="grid gap-3">
              {[
                "relay uses WhatsApp’s linked-device technology, not the official Business API. WhatsApp can sign relay out, and you are responsible for following WhatsApp’s own terms.",
                "Anyone who has your relay password can read your inbox. Use a strong, unique password, or Google sign-in, and tell us immediately if you suspect a problem.",
                "The AI agent writes messages that can be wrong. It is limited by your permissions, but you remain responsible for what is sent from your number.",
                "No system is unbreakable. If we become aware of a breach affecting your data, we will tell you and the authorities without undue delay, as the law requires.",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-[0.65em] h-px w-3 shrink-0 bg-primary" />
                  <span className="text-[15.5px] text-foreground">{t}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="report" n="07" label="Reporting" title="Found a problem?">
            <p>
              If you think you have found a security issue, email{" "}
              <a
                href={`mailto:${SITE.legalEmail}`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {SITE.legalEmail}
              </a>{" "}
              with enough detail to reproduce it. We read every report, we will not take legal
              action against good-faith researchers, and we aim to reply within three working days.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button asChild className="h-11 rounded-full px-6">
                <Link to="/privacy">
                  Privacy policy <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-11 rounded-full px-6">
                <Link to="/terms">Terms of service</Link>
              </Button>
            </div>
          </Section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
