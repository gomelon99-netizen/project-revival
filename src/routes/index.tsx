import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "relay — your WhatsApp inbox, answered with care" },
      {
        name: "description",
        content:
          "Read and answer your WhatsApp chats from the web. relay can handle routine questions with your approval, so you can spend less time at your keyboard.",
      },
      { property: "og:title", content: "relay — your WhatsApp inbox, answered with care" },
      {
        property: "og:description",
        content:
          "Read and answer your WhatsApp chats from the web. relay can handle routine questions with your approval, so you can spend less time at your keyboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const MODES = [
  {
    title: "Autonomous",
    text: "relay answers routine questions on its own. Sensitive actions still need your approval.",
  },
  {
    title: "Hybrid",
    text: "Handle everyday replies automatically. When a customer needs you, relay hands the conversation back.",
  },
  {
    title: "Copilot",
    text: "Review a suggested reply, then use or edit it. You choose every word you send.",
  },
];

function Index() {
  const navigate = useNavigate();

  // Signed-in people go straight to their conversations.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/inbox", replace: true });
    });
  }, [navigate]);

  return (
    <div className="paper flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <Link to="/" aria-label="relay home">
          <Logo />
        </Link>
        <nav aria-label="Account" className="flex items-center gap-4 sm:gap-6">
          <Link
            to="/auth"
            className="rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Sign in
          </Link>
          <Button asChild className="rounded-full px-4 sm:px-5">
            <Link to="/auth">Get started</Link>
          </Button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-12 sm:px-8">
        <section className="grid items-center gap-10 pb-14 pt-8 sm:pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pb-20 lg:pt-16">
          <div className="rise">
            <p className="mb-5 text-sm text-clay">A calmer way to answer WhatsApp</p>
            <h1 className="max-w-xl text-[2.7rem] leading-[1.08] text-foreground sm:text-6xl">
              Your WhatsApp,
              <br className="hidden sm:block" /> answered with care.
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Keep the conversations you already have. Reply from your browser, or let relay help
              with everyday questions while you stay in charge.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Button asChild size="lg" className="h-11 rounded-full px-6">
                <Link to="/auth">Open your inbox</Link>
              </Button>
              <a
                href="#ways-to-reply"
                className="rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                See how relay helps
              </a>
            </div>
            <p className="mt-7 max-w-md text-sm leading-relaxed text-muted-foreground">
              Use the WhatsApp you already have. Your phone keeps working as usual.
            </p>
          </div>

          <figure
            aria-label="Preview of a WhatsApp conversation with a suggested reply"
            className="rise card-soft overflow-hidden"
            style={{ animationDelay: "100ms" }}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-xl bg-accent text-xs font-medium text-accent-foreground"
                >
                  EM
                </span>
                <div>
                  <p className="text-sm font-medium text-foreground">Elena Morris</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Repairs · WhatsApp</p>
                </div>
              </div>
              <span className="text-xs text-muted-foreground">Inbox</span>
            </div>

            <div className="space-y-5 bg-chat px-4 py-6 sm:px-6">
              <p className="text-center text-[11px] text-muted-foreground">Today</p>
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-xl rounded-bl-sm border border-border bg-bubble-in px-4 py-3 text-sm leading-relaxed text-foreground">
                  Hi, can you still fit us in this Friday?
                </div>
              </div>
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-xl rounded-br-sm bg-bubble-out px-4 py-3 text-sm leading-relaxed text-foreground">
                  Of course, Elena. We have a space in the afternoon.
                </div>
              </div>

              <div className="card-soft p-4">
                <p className="text-xs font-medium text-primary">Copilot suggests</p>
                <p className="mt-2 text-sm leading-relaxed text-foreground">
                  Would 2 pm suit you? I’ll keep the slot for you.
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <span className="inline-flex h-8 items-center justify-center rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground">
                    Use
                  </span>
                  <span className="inline-flex h-8 items-center justify-center rounded-full border border-border px-4 text-xs font-medium text-foreground">
                    Edit
                  </span>
                  <span className="ml-auto text-[11px] text-muted-foreground">You decide</span>
                </div>
              </div>
            </div>

            <figcaption className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground sm:px-6">
              Sensitive actions wait for your approval.
            </figcaption>
          </figure>
        </section>

        <section
          id="ways-to-reply"
          className="rise border-t border-border pt-10 sm:pt-12"
          style={{ animationDelay: "180ms" }}
          aria-labelledby="ways-to-reply-heading"
        >
          <h2 id="ways-to-reply-heading" className="text-2xl sm:text-3xl">
            Three ways to reply.
            <span className="mt-2 block font-sans text-sm tracking-normal text-muted-foreground sm:text-base">
              Choose how much you want relay to do.
            </span>
          </h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-0">
            {MODES.map((mode, index) => (
              <div
                key={mode.title}
                className={index > 0 ? "md:border-l md:border-border md:pl-8" : "md:pr-8"}
              >
                <h3 className="text-xl">{mode.title}</h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  {mode.text}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-10 max-w-2xl border-t border-border pt-5 text-sm leading-relaxed text-muted-foreground">
            Link your existing WhatsApp account. Your login is encrypted, never shared, and you
            choose what relay can do.
          </p>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-6 text-xs text-muted-foreground sm:px-8">
        <Logo className="scale-90 origin-left" />
        <p>Your conversations. Your call.</p>
      </footer>
    </div>
  );
}
