import { createFileRoute } from "@tanstack/react-router";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { SITE } from "@/lib/site";

const FAQ: FaqItem[] = [
  {
    q: "Do I need a new WhatsApp number?",
    a: "No. relay links to the number you already use, just like WhatsApp Web. Scan a QR code from Linked devices and your chats appear in the inbox.",
  },
  {
    q: "Will my phone still work normally?",
    a: "Yes. You can reply from your phone or from relay, and both stay in sync. You can turn the AI off for any single chat.",
  },
  {
    q: "Can the AI promise discounts or refunds on its own?",
    a: "Only if you allow it. By default it answers questions, checks stock, quotes prices, and takes orders or bookings—while refunds and custom discounts wait for your approval.",
  },
  {
    q: "What happens outside my opening hours?",
    a: "It pauses automated replies and sends your custom away message. It also hands off to a person when it spots an upset customer or a keyword like “refund”.",
  },
  {
    q: "Can it send bulk broadcasts?",
    a: "No. Sending is capped at 20 messages a minute per number, and follow-ups only nudge customers who were already mid-conversation.",
  },
  {
    q: "How do I stop using relay?",
    a: "Disconnect inside Settings. That deletes the saved WhatsApp session so relay can no longer read or send messages, while your WhatsApp account stays untouched.",
  },
];

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQs — relay" },
      {
        name: "description",
        content:
          "Frequently asked questions about linking WhatsApp, privacy, AI reply modes, and security.",
      },
    ],
  }),
  component: FaqPage,
});

function FaqPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 py-12 sm:py-20">
        <div className="mx-auto w-full max-w-4xl px-5 sm:px-8">
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to home
          </Link>

          <Reveal variant="up">
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Frequently Asked Questions
            </h1>
            <p className="mt-3 text-base text-muted-foreground">
              Everything you need to know about setting up and running relay on your WhatsApp
              business number.
            </p>
          </Reveal>

          <div className="mt-10">
            <FaqList items={FAQ} />
          </div>

          <div className="mt-16 rounded-2xl border border-border bg-secondary/30 p-8 text-center">
            <h2 className="font-display text-xl font-semibold text-foreground">
              Have another question?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Our support team is always happy to help.
            </p>
            <Button asChild variant="outline" className="mt-6 rounded-full">
              <a href={`mailto:${SITE.email}`}>Email support</a>
            </Button>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
