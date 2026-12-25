import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";

import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/store")({
  head: () => ({
    meta: [
      { title: "Commerce — Orders, Bookings & Catalog for WhatsApp | relay" },
      {
        name: "description",
        content:
          "Manage products, services, stock, orders or bookings, payment statuses, and customer records right alongside your WhatsApp inbox and AI agent.",
      },
      {
        property: "og:title",
        content: "Commerce — Orders, Bookings & Catalog for WhatsApp | relay",
      },
      {
        property: "og:description",
        content:
          "One workspace for retail stores and service businesses—connected directly to the catalog your WhatsApp AI quotes from.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StorePage,
});

/* ------------------------------------------------------------------ */

type ModeTab = "products" | "services";

const MODE_DETAILS: Record<
  ModeTab,
  {
    label: string;
    heading: string;
    description: string;
    modules: { title: string; detail: string }[];
    exampleQuestion: string;
    exampleReply: string;
  }
> = {
  products: {
    label: "Product stores",
    heading: "Retail catalog, live stock, and order tracking",
    description:
      "Ideal for furniture shops, boutiques, electronics sellers, bakeries, and delivery businesses taking orders over WhatsApp.",
    modules: [
      {
        title: "Products catalog",
        detail: "Store product names, prices, descriptions, variants, and availability.",
      },
      {
        title: "Inventory statuses",
        detail: "Flag every item as In stock, Low stock, Out of stock, or Custom order.",
      },
      {
        title: "Orders board",
        detail: "Log orders manually or from WhatsApp threads and advance them to Fulfilled.",
      },
      {
        title: "Customer directory",
        detail: "Track repeat buyers, contact info, and total order counts automatically.",
      },
    ],
    exampleQuestion: "Do you still have the walnut 3-seater sofa in stock?",
    exampleReply:
      "Yes — 4 units are currently in stock at $890. Would you like me to reserve one for delivery?",
  },
  services: {
    label: "Service businesses",
    heading: "Service listings, bookings, and client history",
    description:
      "Built for salons, clinics, studios, agencies, consultants, and repair teams booking appointments over WhatsApp.",
    modules: [
      {
        title: "Services catalog",
        detail: "List services, durations, pricing ranges, and booking instructions clearly.",
      },
      {
        title: "Bookings tracker",
        detail:
          "Manage incoming requests from Pending through Confirmed, Preparing, and Fulfilled.",
      },
      {
        title: "Payment tracking",
        detail: "Keep every booking marked Unpaid, Verifying, Paid, or Refunded at a glance.",
      },
      {
        title: "Client records",
        detail: "Merge WhatsApp contacts and past bookings into one searchable client list.",
      },
    ],
    exampleQuestion: "How much is a consultation and are you open Friday?",
    exampleReply:
      "Our initial consultation is $65 (45 min). We have slots open Friday morning—would you like to request one?",
  },
};

const ORDER_STAGES = [
  { name: "Pending", desc: "New order or booking awaiting review." },
  { name: "Confirmed", desc: "Details verified and scheduled with the customer." },
  { name: "Preparing", desc: "Item is being packed or service is underway." },
  { name: "Fulfilled", desc: "Delivered or completed and archived cleanly." },
  { name: "Cancelled", desc: "Closed without fulfillment so reporting stays accurate." },
];

const PAYMENT_STATES = [
  { name: "Unpaid", desc: "Payment has not been received yet." },
  { name: "Verifying", desc: "Transfer or receipt submitted and awaiting check." },
  { name: "Paid", desc: "Confirmed and counted toward paid value." },
  { name: "Refunded", desc: "Returned after human review and approval." },
];

const STORE_FAQ: FaqItem[] = [
  {
    q: "Does the WhatsApp AI pull prices and stock directly from Commerce?",
    a: "Yes. Every product, service, price, stock status, and policy you keep in Commerce becomes the source of truth for your AI agent's replies—so customers get accurate numbers instead of guesses.",
  },
  {
    q: "Can I switch between Products/Orders and Services/Bookings?",
    a: "Yes. Relay adapts the workspace labels and modules automatically based on whether your business sells physical products or bookable services.",
  },
  {
    q: "Do I have to create customer records manually?",
    a: "No. Customers from your WhatsApp conversations are automatically merged with your orders and bookings into one unified Customers directory with order counts.",
  },
  {
    q: "Can the AI issue refunds or custom discounts without asking?",
    a: "No—unless you explicitly change that permission. By default, sensitive actions like refunds and custom discounts pause and wait for a teammate's approval.",
  },
  {
    q: "Where do I access the Commerce dashboard?",
    a: "Click Open Commerce on this page (or Commerce inside the app sidebar after signing in). It opens your dedicated workspace alongside Inbox and Developers.",
  },
];

const JUMP_LINKS = [
  { href: "#overview", label: "Overview" },
  { href: "#modes", label: "Products & services" },
  { href: "#pipeline", label: "Orders & payments" },
  { href: "#customers", label: "Customers" },
  { href: "#ai-sync", label: "AI catalog sync" },
  { href: "#faq", label: "FAQ" },
];

/* ------------------------------------------------------------------ */

function StorePage() {
  const [modeTab, setModeTab] = useState<ModeTab>("products");
  const activeMode = MODE_DETAILS[modeTab];

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="overflow-x-clip bg-background pb-14 pt-12 sm:pb-20 sm:pt-16">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <Reveal variant="left" immediate delay={40}>
                <p className="text-xs font-medium text-muted-foreground">
                  Relay Commerce · Catalog, orders & bookings
                </p>
                <h1 className="mt-2 font-display text-[1.7rem] font-bold leading-[1.2] tracking-[-0.025em] text-foreground sm:text-[2.1rem]">
                  Manage products, services,{" "}
                  <span className="title-accent">orders, and customers</span> beside WhatsApp
                </h1>
              </Reveal>

              <Reveal variant="left" immediate delay={140}>
                <p className="mt-4 max-w-2xl text-[15.5px] leading-[1.7] text-muted-foreground">
                  Stop hunting through old chat threads for prices, order statuses, or customer
                  history. Commerce keeps your catalog, bookings or orders, payment states, and
                  client records organized in one dashboard—synced straight to your AI agent.
                </p>
              </Reveal>

              <Reveal variant="up" immediate delay={240}>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Button
                    asChild
                    size="lg"
                    className="h-11 rounded-full bg-foreground px-6 text-sm font-medium text-background hover:bg-foreground/90"
                  >
                    <Link to="/commerce">
                      Open Commerce
                      <ArrowRight className="ml-2 size-4" />
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="h-11 rounded-full border-border px-6 text-sm font-medium text-foreground hover:border-foreground"
                  >
                    <a href="#modes">Explore features</a>
                  </Button>
                </div>
              </Reveal>
            </div>

            <Reveal variant="up" immediate delay={300}>
              <nav
                aria-label="Commerce page sections"
                className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-4 text-xs font-medium text-muted-foreground"
              >
                {JUMP_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="whitespace-nowrap transition-colors hover:text-foreground"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </Reveal>

            <Reveal variant="scale" immediate delay={340} className="mt-8">
              <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-lift)]">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-secondary/60 px-4 py-2.5">
                  <span className="font-mono text-[11px] text-muted-foreground">
                    relay / commerce
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Products · Services · Orders · Customers
                  </span>
                </div>
                <div className="overflow-hidden bg-background">
                  <img
                    src="/assets/aistudio/image_c94773cb.png"
                    alt="Relay Commerce dashboard showing booking value, open bookings, customers, services, 14-day trend chart, and status breakdown"
                    referrerPolicy="no-referrer"
                    className="block h-auto w-[calc(100%+18px)] max-w-none select-none object-cover object-left-top"
                  />
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Overview steps */}
        <section
          id="overview"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary/35 py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="up" className="max-w-xl">
              <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                From chat inquiry to <span className="title-accent">fulfilled order</span>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Every stage happens in one calm workflow connected to the WhatsApp number your
                customers already message.
              </p>
            </Reveal>

            <ol className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-3 md:gap-10">
              {[
                {
                  n: "01",
                  title: "Add your products or services",
                  desc: "Enter prices, stock states, or service details once. Relay uses the same catalog across your dashboard and AI replies.",
                },
                {
                  n: "02",
                  title: "Record orders and bookings",
                  desc: "Log requests manually or from WhatsApp conversations, complete with status tracking and payment states.",
                },
                {
                  n: "03",
                  title: "Track fulfillment & repeat clients",
                  desc: "Watch your 14-day trend chart, status breakdown, and unified customer directory stay up to date automatically.",
                },
              ].map((step, idx) => (
                <li key={step.n}>
                  <Reveal variant="up" delay={idx * 100} className="hover-lift space-y-2">
                    <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                      {step.n}
                    </span>
                    <h3 className="font-display text-base font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{step.desc}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Products vs Services interactive toggle */}
        <section
          id="modes"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="left" className="max-w-xl">
              <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                Adapts to how your <span className="title-accent">business sells</span>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Whether you ship physical inventory or book client appointments, Commerce adjusts
                its terminology and workflow to match.
              </p>
            </Reveal>

            <div
              role="tablist"
              aria-label="Business types"
              className="mt-7 inline-flex max-w-full overflow-x-auto rounded-full border border-border bg-secondary/40 p-1 [scrollbar-width:none]"
            >
              {(["products", "services"] as const).map((key) => {
                const selected = key === modeTab;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setModeTab(key)}
                    className={cn(
                      "cursor-pointer whitespace-nowrap rounded-full px-5 py-1.5 text-sm font-medium transition-colors",
                      selected
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {MODE_DETAILS[key].label}
                  </button>
                );
              })}
            </div>

            <div
              key={modeTab}
              className="rise mt-8 grid gap-10 border-t border-border pt-8 lg:grid-cols-[1.2fr_0.8fr] lg:gap-14"
            >
              <div>
                <h3 className="font-display text-xl font-semibold text-foreground">
                  {activeMode.heading}
                </h3>
                <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                  {activeMode.description}
                </p>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {activeMode.modules.map((mod) => (
                    <div key={mod.title} className="rounded-xl border border-border bg-card p-4">
                      <h4 className="flex items-center gap-2 font-display text-sm font-semibold text-foreground">
                        <Check className="size-4 shrink-0 text-primary-ink" />
                        <span>{mod.title}</span>
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                        {mod.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex min-w-0 flex-col justify-center rounded-2xl border border-border bg-chat p-5 sm:p-6">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Example WhatsApp reply using your catalog
                </p>
                <div className="mt-4 space-y-3">
                  <div className="bubble bubble-in text-foreground">
                    {activeMode.exampleQuestion}
                  </div>
                  <div className="bubble bubble-out text-foreground">{activeMode.exampleReply}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Order & Payment pipeline */}
        <section
          id="pipeline"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary/35 py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="up" className="max-w-2xl">
              <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                Clear status and <span className="title-accent">payment tracking</span>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Every order and booking carries its own fulfillment stage and payment state, so
                nothing gets forgotten between shift handovers.
              </p>
            </Reveal>

            <div className="mt-9 grid gap-8 lg:grid-cols-2 lg:gap-12">
              <Reveal variant="left" delay={80}>
                <h3 className="text-xs font-semibold text-muted-foreground">
                  Fulfillment statuses
                </h3>
                <ol className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">
                  {ORDER_STAGES.map((stage, idx) => (
                    <li key={stage.name} className="flex items-start gap-3.5 px-4 py-3.5">
                      <span className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{stage.name}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{stage.desc}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </Reveal>

              <Reveal variant="right" delay={120}>
                <h3 className="text-xs font-semibold text-muted-foreground">Payment states</h3>
                <ul className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">
                  {PAYMENT_STATES.map((state) => (
                    <li key={state.name} className="px-4 py-3.5">
                      <p className="text-sm font-semibold text-foreground">{state.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{state.desc}</p>
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          </div>
        </section>

        {/* Customers & AI Catalog Sync */}
        <section
          id="customers"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 md:grid-cols-2 md:gap-14">
              <Reveal variant="left">
                <h2 className="font-display text-[1.3rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.55rem]">
                  One customer directory across <span className="title-accent">every thread</span>
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                  Relay merges contacts from your WhatsApp conversations with saved customer records
                  and completed orders or bookings—so your team immediately sees who is messaging
                  and how often they buy.
                </p>
              </Reveal>

              <Reveal variant="right" delay={100} className="scroll-mt-20">
                <div id="ai-sync">
                  <h2 className="font-display text-[1.3rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.55rem]">
                    Live answers straight from your{" "}
                    <span className="title-accent">real catalog</span>
                  </h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    When you update a price, mark an item out of stock, or add a new service in
                    Commerce, your WhatsApp AI agent uses the updated details immediately—while
                    holding refunds and custom discounts for your approval.
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary/35 py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.4fr] lg:gap-16">
              <Reveal variant="left">
                <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                  Commerce <span className="title-accent">FAQ</span>
                </h2>
                <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
                  Common questions about catalogs, bookings, payments, and AI syncing.
                </p>
              </Reveal>
              <Reveal variant="right" delay={100}>
                <FaqList items={STORE_FAQ} />
              </Reveal>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="overflow-x-clip bg-background py-16 sm:py-20">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="scale">
              <div className="rounded-2xl bg-foreground px-6 py-12 text-background sm:px-12 sm:py-14">
                <div className="flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
                  <div className="max-w-xl">
                    <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-background sm:text-[1.6rem]">
                      Keep your catalog, orders, and WhatsApp inbox{" "}
                      <span className="title-accent-invert">in sync.</span>
                    </h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-background/75">
                      Open Commerce to add your products or services and start tracking incoming
                      orders and bookings in minutes.
                    </p>
                  </div>
                  <Button
                    asChild
                    size="lg"
                    className="h-11 shrink-0 rounded-full bg-background px-6 text-sm font-medium text-foreground hover:bg-background/90"
                  >
                    <Link to="/commerce">
                      Open Commerce
                      <ArrowRight className="ml-2 size-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
