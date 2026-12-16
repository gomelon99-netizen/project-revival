import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, FileCheck2, Lock, ShieldCheck, SlidersHorizontal, UserRound } from "lucide-react";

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
    icon: Lock,
    title: "Your conversations stay private",
    text: "Only people signed in to your account can open your inbox. Your customers’ messages are not part of anyone else’s workspace.",
  },
  {
    icon: SlidersHorizontal,
    title: "You set the boundaries",
    text: "Choose what relay may answer, what it must verify and what always needs your approval. The rules are yours, chat by chat or across the whole inbox.",
  },
  {
    icon: UserRound,
    title: "A person stays in charge",
    text: "Relay can handle the routine work, but it does not have to make the difficult call. Complaints, refunds, discounts and uncertain replies can come back to you.",
  },
  {
    icon: FileCheck2,
    title: "Your messages remain understandable",
    text: "Every suggested reply is shown before you use it. You can edit it, discard it or take over the conversation yourself.",
  },
];

function SecurityPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pb-20 sm:pt-24">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Security</p>
            <h1 className="mt-5 max-w-3xl text-[2.45rem] font-medium leading-[1.08] tracking-[-0.035em] text-foreground sm:text-[3.45rem]">
              A private inbox, with you in control.
            </h1>
            <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
              relay helps you reply faster without handing your customer relationships to a black
              box. You decide who can see the inbox, what can be sent and when a conversation needs a
              person.
            </p>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="grid gap-4 sm:grid-cols-2">
            {PROMISES.map((promise) => {
              const Icon = promise.icon;
              return (
                <article key={promise.title} className="rounded-2xl border border-border bg-card p-6 sm:p-7">
                  <Icon className="size-5 text-primary" />
                  <h2 className="mt-6 text-[1.35rem] font-medium leading-snug tracking-[-0.02em] text-foreground">
                    {promise.title}
                  </h2>
                  <p className="mt-3 text-[15.5px] leading-relaxed text-muted-foreground">{promise.text}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="border-y border-border bg-secondary/60">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">The important part</p>
              <h2 className="mt-4 max-w-md text-[1.9rem] font-medium leading-tight tracking-[-0.025em] text-foreground sm:text-[2.35rem]">
                Good automation knows when to stop.
              </h2>
            </div>
            <div className="grid gap-5 text-[16px] leading-[1.75] text-muted-foreground">
              <p>
                Relay is designed to keep ordinary conversations moving and make unusual ones visible.
                If a customer is upset, the answer is unclear or the action is sensitive, you can
                require a human reply.
              </p>
              <p>
                No automated reply is a guarantee of truth. Keep your business details current, set
                sensible permissions and review anything that could affect a customer’s money or trust.
              </p>
              <ul className="grid gap-3 text-[15.5px] text-foreground">
                {["You can disconnect your WhatsApp at any time.", "You can change permissions whenever your business changes.", "You can delete conversations and close your account.", "You can report a concern directly to our team."].map((item) => (
                  <li key={item} className="flex gap-3"><ShieldCheck className="mt-[0.25em] size-4 shrink-0 text-primary" />{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="card-soft flex flex-col items-start gap-6 p-7 sm:p-9 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-[1.45rem] font-medium tracking-[-0.02em] text-foreground">Want the practical version?</h2>
              <p className="mt-2 text-[15px] text-muted-foreground">See what you set up, what relay handles and where you stay in charge.</p>
            </div>
            <Button asChild className="h-11 shrink-0 rounded-full px-6">
              <Link to="/how-it-works">How it works <ArrowRight className="size-4" /></Link>
            </Button>
          </div>
          <p className="mt-8 text-sm text-muted-foreground">
            Found a concern? Contact <a href={`mailto:${SITE.legalEmail}`} className="font-medium text-primary underline-offset-4 hover:underline">{SITE.legalEmail}</a>.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
