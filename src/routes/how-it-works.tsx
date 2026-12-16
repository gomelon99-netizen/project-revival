import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Info } from "lucide-react";

import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How relay works — linking, modes and permissions" },
      {
        name: "description",
        content:
          "A step-by-step walkthrough of relay: linking your WhatsApp, setting up your business profile, choosing a mode, permissions, escalation, working hours, follow-ups and the inbox.",
      },
      { property: "og:title", content: "How relay works — linking, modes and permissions" },
      {
        property: "og:description",
        content:
          "Linking your WhatsApp, setting up your business profile, choosing a mode, permissions, escalation and follow-ups, explained step by step.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HowItWorks,
});

/* ------------------------------------------------------------------ */

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-[16.5px] leading-[1.75] text-muted-foreground">{children}</p>;
}

function UL({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="grid gap-3">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-[16px] leading-relaxed text-foreground">
          <Check className="mt-[0.45em] size-4 shrink-0 text-primary" strokeWidth={2.2} />
          <span className="text-muted-foreground">{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Tip({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <aside className="rounded-2xl border border-border bg-secondary/60 p-5">
      <div className="flex items-center gap-2">
        <Info className="size-4 text-primary" />
        <p className="text-sm font-medium text-primary">{title}</p>
      </div>
      <div className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
    </aside>
  );
}

function Step({
  id,
  n,
  kicker,
  title,
  children,
}: {
  id: string;
  n: string;
  kicker: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-28 border-t border-border pt-14 first:border-t-0 first:pt-0"
    >
      <div className="flex items-baseline gap-4">
        <span className="font-sans text-[12px] tabular-nums text-muted-foreground">{n}</span>
        <p className="text-sm text-muted-foreground">{kicker}</p>
      </div>
      <h2 className="mt-3 text-[1.6rem] font-medium leading-snug tracking-[-0.02em] text-foreground sm:text-[1.9rem]">
        {title}
      </h2>
      <div className="mt-6 grid gap-5">{children}</div>
    </section>
  );
}

const STEPS = [
  { id: "link", n: "01", label: "Link your WhatsApp" },
  { id: "profile", n: "02", label: "Set up your business profile" },
  { id: "personality", n: "03", label: "Give the agent a voice" },
  { id: "mode", n: "04", label: "Choose a mode" },
  { id: "permissions", n: "05", label: "Set permissions" },
  { id: "escalation", n: "06", label: "Escalation and hours" },
  { id: "follow-ups", n: "07", label: "Follow-ups" },
  { id: "team", n: "08", label: "Bring in your team" },
  { id: "inbox", n: "09", label: "Day to day in the inbox" },
  { id: "limits", n: "10", label: "What relay doesn't do" },
];

const FAQ: FaqItem[] = [
  {
    q: "The QR code expired before I could scan it.",
    a: "Codes time out after a short while. Choose Connect again to get a fresh one, then scan it from WhatsApp → Linked devices on your phone. Make sure your phone has an internet connection when you scan.",
  },
  {
    q: "I scanned the code but messages aren’t arriving.",
    a: "Check Settings to see the connection state and the last connected time. WhatsApp sometimes pauses a linked device after a long period offline; pressing Connect again usually restores it. If it still fails, disconnect and relink, and write to us if it persists.",
  },
  {
    q: "Why do old conversations appear in the inbox?",
    a: "When a device links, WhatsApp sends a history sync, which is why your inbox fills up with recent chats. relay saves them so you can search and reply to them later. The amount synced depends on WhatsApp and your phone.",
  },
  {
    q: "Will disconnecting delete my chats?",
    a: "Disconnecting deletes the saved WhatsApp login, so relay can no longer read or send anything. Messages already in your database stay until you delete them or close your account. Your WhatsApp account is untouched either way.",
  },
  {
    q: "Can more than one person use the same inbox?",
    a: "You can assign chats to teammates and choose round-robin or first-available assignment. Teammates are listed by name and contact so relay can escalate to them; each person needs their own relay login to read the inbox.",
  },
];

function HowItWorks() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-14 sm:px-8 sm:pb-16 sm:pt-20">
            <p className="text-sm font-medium text-primary">How it works</p>
            <h1 className="mt-4 max-w-3xl text-[2.1rem] font-medium leading-[1.1] tracking-[-0.03em] text-foreground sm:text-[2.75rem]">
              From scanning a code to handing a chat back to you.
            </h1>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
              Everything relay does is set up in a handful of screens, and you can change any of it
              later. This is the whole process, in the order you will do it.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-11 rounded-full px-6">
                <Link to="/auth">
                  Get started <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-6">
                <Link to="/security">Security model</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Content */}
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[15rem_1fr] lg:gap-20 lg:py-24">
          <nav aria-label="Steps" className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              The steps
            </p>
            <ol className="mt-5 hidden gap-2.5 lg:grid">
              {STEPS.map((s) => (
                <li key={s.id} className="flex gap-3 text-[13px] leading-snug">
                  <span className="w-5 shrink-0 tabular-nums text-muted-foreground/60">{s.n}</span>
                  <a
                    href={`#${s.id}`}
                    className="link-quiet text-muted-foreground hover:text-foreground"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ol>
            <details className="lg:hidden">
              <summary className="cursor-pointer text-sm font-medium text-primary">
                Show steps
              </summary>
              <ol className="mt-3 grid gap-2">
                {STEPS.map((s) => (
                  <li key={s.id} className="flex gap-3 text-[14px]">
                    <span className="w-5 tabular-nums text-muted-foreground/60">{s.n}</span>
                    <a href={`#${s.id}`} className="text-foreground">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ol>
            </details>
          </nav>

          <article className="grid max-w-[46rem] gap-16">
            <Step id="link" n="01" kicker="Start here" title="Link your WhatsApp">
              <P>
                Create an account with email or Google. Then open <strong>Settings</strong> and
                choose <strong>Connect</strong>. relay shows a QR code. On your phone, open
                WhatsApp, tap the menu, choose <em>Linked devices</em> and scan it.
              </P>
              <P>
                This is the same companion-device technology behind WhatsApp Web. Your phone stays
                logged in and keeps working as normal, and WhatsApp will list relay among your
                linked devices. You can remove it there at any time, or use Disconnect in relay,
                which also deletes the saved login from our servers.
              </P>
              <UL
                items={[
                  "Recent chats sync into the inbox, so you can reply to conversations you started on your phone.",
                  "Settings shows the current state, your linked number and the last connected time.",
                  "Codes expire. If yours does, choose Connect again for a new one.",
                ]}
              />
              <Tip title="Before you start">
                Use a phone with a stable connection, and make sure you are the owner of the number
                or have permission from the owner. Linking someone else’s number without consent
                breaks our{" "}
                <Link
                  to="/terms"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  terms
                </Link>
                .
              </Tip>
            </Step>

            <Step
              id="profile"
              n="02"
              kicker="Teach it the facts"
              title="Set up your business profile"
            >
              <P>
                The agent answers from your business profile. It does not browse the internet for
                your prices or make them up. The more complete the profile, the fewer awkward
                replies.
              </P>
              <UL
                items={[
                  "Business name, category, a plain description of what you do.",
                  "Every phone number and email customers can use.",
                  "Each branch, with building, street and a landmark people can find.",
                  "Opening hours per day.",
                  "Products with price, stock and variants, or services with descriptions and prices.",
                  "FAQs, and policies on returns, refunds, cancellations, privacy and warranties.",
                ]}
              />
              <P>
                If you already have a website, paste the address into the website import field and
                relay drafts the profile for you.{" "}
                <strong>Nothing is saved until you review it</strong> and press Save business
                details. You can also import FAQs and policies from a Markdown file; imported text
                stays editable.
              </P>
              <Tip title="A habit that pays off">
                Update stock and prices when they change, even roughly. An out-of-date price is the
                most common way an AI reply goes wrong.
              </Tip>
            </Step>

            <Step
              id="personality"
              n="03"
              kicker="Make it sound like you"
              title="Give the agent a voice"
            >
              <P>
                Choose how the agent presents itself: a name, how it refers to itself, its role in
                your business and a short description of its character. Pick a tone, or write your
                own guidance.
              </P>
              <div className="flex flex-wrap gap-2">
                {["Friendly", "Warm", "Professional", "Concise", "Playful", "Caring"].map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-border px-3.5 py-1.5 text-[13.5px] text-foreground"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <P>
                Add a signature if you want every message to end the same way, and a greeting
                message for the first reply of a new conversation, if you want one.
              </P>
            </Step>

            <Step id="mode" n="04" kicker="Set the level of autonomy" title="Choose a mode">
              <P>
                The default is <strong>Hybrid</strong>. It answers the routine things and passes the
                rest to you. If you would rather read every word before it goes out, choose{" "}
                <strong>Copilot</strong>. If you want the inbox handled, choose{" "}
                <strong>Autonomous</strong>.
              </P>
              <UL
                items={[
                  "Copilot: drafts only. You tap Use or Edit to send.",
                  "Hybrid: routine replies go out automatically; anything sensitive waits for you.",
                  "Autonomous: replies are sent straight away within your permissions and rules.",
                ]}
              />
              <P>
                You can override the mode on a single chat: switch it to <strong>AI</strong>,{" "}
                <strong>AI assisted</strong>, <strong>Human</strong>,{" "}
                <strong>Waiting for human</strong> or <strong>Resolved</strong>. The per-chat choice
                always wins. A new message reopens a resolved chat.
              </P>
            </Step>

            <Step id="permissions" n="05" kicker="Define the limits" title="Set permissions">
              <P>
                Every action the agent might take has a permission. Set it once for the account and
                adjust per chat when you need to.
              </P>
              <div className="overflow-hidden rounded-2xl border border-border">
                {[
                  ["Answer questions", "Allowed"],
                  ["Check stock", "Allowed"],
                  ["Generate quotes", "Allowed"],
                  ["Create orders", "Allowed"],
                  ["Confirm payments", "Verify first"],
                  ["Promises about delivery", "Verified info only"],
                  ["Issue refunds", "Your approval"],
                ].map(([a, l]) => (
                  <div
                    key={a}
                    className="flex items-center justify-between gap-4 border-b border-border px-5 py-3 text-[14.5px] last:border-b-0"
                  >
                    <span className="text-foreground">{a}</span>
                    <span className="rounded-full bg-secondary px-3 py-1 text-[12px] font-medium text-secondary-foreground">
                      {l}
                    </span>
                  </div>
                ))}
              </div>
              <P>
                The five levels are: <strong>Allowed</strong> (on its own),{" "}
                <strong>Verified info only</strong> (only facts from your profile),{" "}
                <strong>Verify first</strong> (a person checks the details before it is confirmed),{" "}
                <strong>Human approval</strong> (drafted, sent only after you approve), and{" "}
                <strong>Blocked</strong>.
              </P>
            </Step>

            <Step
              id="escalation"
              n="06"
              kicker="Know when to stop"
              title="Escalation and working hours"
            >
              <P>
                Tell relay when to give up gracefully. It stops replying and passes the chat to a
                person when:
              </P>
              <UL
                items={[
                  "A message contains one of your keywords, for example refund, complaint, cancel, lawyer or manager.",
                  "The conversation goes past a set number of AI replies without a resolution (four by default).",
                  "The customer sounds upset or relay isn’t sure how to answer.",
                ]}
              />
              <P>
                Add working hours in your time zone. Outside them, the agent holds the conversation
                instead of answering, and sends the holding message you write. You can turn the
                feature off entirely if you want replies around the clock.
              </P>
            </Step>

            <Step id="follow-ups" n="07" kicker="When someone goes quiet" title="Follow-ups">
              <P>
                A customer asks about a product, relay answers, and they disappear. A follow-up can
                bring the conversation back without you having to remember it.
              </P>
              <UL
                items={[
                  "Choose how long to wait after relay’s reply (24 hours by default).",
                  "Set how many follow-ups are allowed, one by default.",
                  "Write instructions so the nudge sounds like you.",
                  "If you reply first, or the customer answers, the follow-up is cancelled.",
                ]}
              />
              <P>
                Follow-ups are checked hourly in the background. They are never sent to people who
                never wrote to you, and there is no bulk or scheduled messaging.
              </P>
            </Step>

            <Step id="team" n="08" kicker="Nobody answers alone" title="Bring in your team">
              <P>
                List the people who can pick up conversations, with a name and contact details.
                Choose how chats are assigned: round-robin so the load is shared, or first
                available. When the agent escalates, it assigns the chat and tells you who has it.
              </P>
              <P>
                A teammate who needs to read and reply needs their own relay account. Assignment
                tells everyone who is responsible; it does not share logins.
              </P>
            </Step>

            <Step id="inbox" n="09" kicker="Everyday use" title="Day to day in the inbox">
              <UL
                items={[
                  "Read the list of chats, with an AI summary and a tone reading on each.",
                  "Reply from the message box, with photos, voice notes or documents, up to 6 MB.",
                  "Approve, edit or discard a suggested reply with a single tap.",
                  "Switch a chat’s handling mode, or add an instruction for that chat only.",
                  "Assign a chat to a teammate, or mark it resolved.",
                  "Start a new chat by typing a phone number; relay checks the number is on WhatsApp first.",
                ]}
              />
            </Step>

            <Step id="limits" n="10" kicker="Honest limits" title="What relay doesn't do">
              <P>
                relay is a focused tool. Knowing its edges matters as much as knowing its features.
              </P>
              <UL
                items={[
                  "It does not send bulk campaigns, broadcasts or scheduled blasts, and there is no bulk import of contacts.",
                  "It does not read every message in WhatsApp beyond what is synced and sent through your linked device, and it cannot see chats on your phone that never reach it.",
                  "It does not access your payments, and it does not collect card details.",
                  "It does not make decisions that need a human. Refunds, disputes and complaints go to you.",
                  "It is not an official WhatsApp product and is not affiliated with Meta.",
                ]}
              />
            </Step>
          </article>
        </div>

        {/* FAQ */}
        <section className="border-t border-border bg-secondary/60">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
            <div>
              <p className="text-sm font-medium text-primary">Troubleshooting</p>
              <h2 className="mt-3 text-[1.6rem] font-medium leading-snug tracking-[-0.02em] text-foreground sm:text-[1.9rem]">
                If something doesn’t work
              </h2>
              <p className="mt-5 text-[15.5px] leading-relaxed text-muted-foreground">
                Most problems come from a lapsed link. If these don’t help, email{" "}
                <a
                  href={`mailto:${SITE.email}`}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  {SITE.email}
                </a>
                .
              </p>
            </div>
            <FaqList items={FAQ} />
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-border">
          <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
            <div className="card-soft flex flex-col items-start gap-6 p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
              <p className="max-w-xl text-[1.6rem] font-medium leading-snug tracking-[-0.02em] text-foreground">
                Ten minutes of setup, then it keeps going.
              </p>
              <Button asChild size="lg" className="h-11 shrink-0 rounded-full px-6">
                <Link to="/auth">
                  Open your inbox <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
