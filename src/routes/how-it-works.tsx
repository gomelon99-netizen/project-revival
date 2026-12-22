import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Info } from "lucide-react";
import { useState } from "react";

import shopOpsImg from "@/assets/images/hero_shop_operations_1797503502953.jpg";
import howItWorksTeamImg from "@/assets/images/how_it_works_team_1797503118953.jpg";
import hybridInboxImg from "@/assets/images/inbox_mode_hybrid_1797853013139.jpg";
import mobileLinkImg from "@/assets/images/mobile_storefront_link_1797503502716.jpg";
import inboxShowcaseImg from "@/assets/images/relay_real_inbox_showcase_1797847372459.jpg";
import teamHandoffImg from "@/assets/images/team_handoff_desk_1797503502021.jpg";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How relay works — from setup to a calmer inbox" },
      {
        name: "description",
        content:
          "A practical walkthrough of relay: set up your business, choose how much help you want and keep the conversations that matter moving.",
      },
      { property: "og:title", content: "How relay works — from setup to a calmer inbox" },
      {
        property: "og:description",
        content:
          "Set up your business profile, choose how relay should help and keep control of the replies that matter.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HowItWorks,
});

/* ------------------------------------------------------------------ */

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-[16px] leading-[1.75] text-muted-foreground">{children}</p>;
}

function UL({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="grid gap-3">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-[15.5px] leading-relaxed text-foreground">
          <Check className="mt-[0.35em] size-4 shrink-0 text-foreground" strokeWidth={2.2} />
          <span className="text-muted-foreground">{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Tip({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <aside className="rounded-lg border border-border bg-secondary/70 p-5">
      <div className="flex items-center gap-2">
        <Info className="size-4 text-foreground" />
        <p className="text-sm font-medium text-foreground">{title}</p>
      </div>
      <div className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{children}</div>
    </aside>
  );
}

function EditorialImage({
  src,
  alt,
  fallback,
  aspect = "aspect-[4/3]",
  objectPosition = "object-center",
}: {
  src: string;
  alt: string;
  fallback: string;
  aspect?: string;
  objectPosition?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-secondary">
      {failed ? (
        <div
          className={`flex ${aspect} w-full items-center justify-center p-8 text-center text-sm text-muted-foreground`}
        >
          {fallback}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`block ${aspect} w-full select-none object-cover ${objectPosition}`}
        />
      )}
    </div>
  );
}

function Step({
  id,
  n,
  kicker,
  title,
  media,
  children,
}: {
  id: string;
  n: string;
  kicker: string;
  title: string;
  media?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-28 border-t border-border pt-14 first:border-t-0 first:pt-0 sm:pt-16"
    >
      <div
        className={
          media
            ? "grid items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12"
            : "max-w-[46rem]"
        }
      >
        <div className="min-w-0">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-xs tabular-nums text-muted-foreground">{n}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <p className="text-sm text-muted-foreground">{kicker}</p>
          </div>
          <h2 className="mt-3 text-[1.3rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.55rem]">
            {title}
          </h2>
          <div className="mt-5 grid gap-5">{children}</div>
        </div>
        {media && <div className="lg:sticky lg:top-24">{media}</div>}
      </div>
    </section>
  );
}

const FAQ: FaqItem[] = [
  {
    q: "I cannot connect my WhatsApp.",
    a: "Open Settings and choose Connect again to restart the setup. Keep your phone nearby with a stable connection. If it still does not work, disconnect and try once more before contacting us.",
  },
  {
    q: "My messages are not arriving.",
    a: "Check Settings to see whether your WhatsApp is connected. Reconnecting usually restores a paused connection. If it still fails, disconnect and set it up again, then write to us if the problem persists.",
  },
  {
    q: "Why do older conversations appear in the inbox?",
    a: "relay brings in recent conversations so you can continue them without starting over. The amount available depends on your WhatsApp account and phone.",
  },
  {
    q: "Will disconnecting delete my chats?",
    a: "Disconnecting removes relay’s access to WhatsApp, so it can no longer read or send anything. Messages already in your inbox stay until you delete them or close your account. Your WhatsApp account is untouched either way.",
  },
  {
    q: "Can more than one person use the same inbox?",
    a: "You can assign chats to teammates and choose round-robin or first-available assignment. Teammates are listed by name and contact so relay can escalate to them; each person needs their own relay login to read the inbox.",
  },
];

function HowItWorks() {
  return (
    <div className="site-violet flex min-h-dvh flex-col overflow-x-clip bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-12 pt-14 sm:px-8 sm:pb-16 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <div>
              <p className="text-sm font-medium text-foreground">How it works</p>
              <h1 className="mt-4 max-w-2xl text-balance text-[1.7rem] font-semibold leading-[1.2] tracking-[-0.03em] text-foreground sm:text-[2.1rem]">
                From setup to a <span className="title-accent">calmer WhatsApp inbox</span>.
              </h1>
              <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-muted-foreground">
                Everything relay does is set up in a handful of screens, and you can change any of
                it later. This is the whole process, in the order you will do it.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-full bg-foreground px-6 text-background hover:bg-foreground/90"
                >
                  <Link to="/auth">
                    Get started <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-6">
                  <Link to="/security">Security model</Link>
                </Button>
              </div>
            </div>

            <EditorialImage
              src={howItWorksTeamImg}
              alt="Team setting up relay together around laptops and their business phone"
              fallback="Relay setup overview"
            />
          </div>
        </section>

        {/* Content */}
        <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
          <article className="grid gap-16 sm:gap-20">
            <Step
              id="link"
              n="01"
              kicker="Start here"
              title="Link your WhatsApp"
              media={
                <EditorialImage
                  src={mobileLinkImg}
                  alt="Business owner linking her existing WhatsApp number on her phone"
                  fallback="Link your existing WhatsApp number"
                  objectPosition="object-[50%_20%]"
                />
              }
            >
              <P>
                Create an account with email or Google. Then open <strong>Settings</strong> and
                choose <strong>Connect</strong>. Follow the short on-screen setup and keep your
                phone nearby. Your existing number stays the same.
              </P>
              <P>
                Your phone keeps working as normal. You can pause or disconnect relay whenever you
                want, without changing your WhatsApp account or number.
              </P>
              <UL
                items={[
                  "Recent chats sync into the inbox, so you can reply to conversations you started on your phone.",
                  "Settings shows the current state, your linked number and the last connected time.",
                  "If setup pauses, choose Connect again to restart it.",
                ]}
              />
              <Tip title="Before you start">
                Use a phone with a stable connection, and make sure you are the owner of the number
                or have permission from the owner. Linking someone else’s number without consent
                breaks our{" "}
                <Link
                  to="/terms"
                  className="font-medium text-foreground underline underline-offset-4 hover:opacity-75"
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
              media={
                <EditorialImage
                  src={shopOpsImg}
                  alt="Retail shop staff managing catalog details, pricing, and daily orders"
                  fallback="Your catalog and business details"
                />
              }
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
              <p className="text-sm font-medium text-foreground">
                Available tones: Friendly · Warm · Professional · Concise · Playful · Caring
              </p>
              <P>
                Add a signature if you want every message to end the same way, and a greeting
                message for the first reply of a new conversation, if you want one.
              </P>
            </Step>

            <Step
              id="mode"
              n="04"
              kicker="Set the level of autonomy"
              title="Choose a mode"
              media={
                <EditorialImage
                  src={hybridInboxImg}
                  alt="Relay shared inbox in Hybrid mode showing automated replies alongside a handoff alert"
                  fallback="Copilot, Hybrid, and Autonomous modes"
                  objectPosition="object-left-top"
                />
              }
            >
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
              <div className="overflow-hidden rounded-xl border border-border">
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
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3 text-[14.5px] last:border-b-0 sm:px-5"
                  >
                    <span className="text-foreground">{a}</span>
                    <span className="shrink-0 text-sm font-medium text-foreground">{l}</span>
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

            <Step
              id="team"
              n="08"
              kicker="Nobody answers alone"
              title="Bring in your team"
              media={
                <EditorialImage
                  src={teamHandoffImg}
                  alt="Two teammates coordinating an escalated customer conversation at a desk"
                  fallback="Escalations routed to your team"
                />
              }
            >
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

            <Step
              id="inbox"
              n="09"
              kicker="Everyday use"
              title="Day to day in the inbox"
              media={
                <EditorialImage
                  src={inboxShowcaseImg}
                  alt="Relay shared WhatsApp inbox showing filters, AI suggestions, and active conversation thread"
                  fallback="Relay shared inbox preview"
                  aspect="aspect-[16/10]"
                  objectPosition="object-left-top"
                />
              }
            >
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
                ]}
              />
            </Step>
          </article>
        </div>

        {/* FAQ */}
        <section className="border-t border-border bg-secondary">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
            <div>
              <p className="text-sm font-medium text-foreground">Troubleshooting</p>
              <h2 className="mt-3 text-[1.3rem] font-semibold leading-snug tracking-[-0.02em] text-foreground sm:text-[1.55rem]">
                If something doesn’t work
              </h2>
              <p className="mt-5 text-[15.5px] leading-relaxed text-muted-foreground">
                Most problems come from a lapsed link. If these don’t help, email{" "}
                <a
                  href={`mailto:${SITE.email}`}
                  className="font-medium text-foreground underline underline-offset-4 hover:opacity-75"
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
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <p className="max-w-xl text-[1.5rem] font-semibold leading-snug tracking-[-0.02em] text-foreground">
                Ten minutes of setup, then it keeps going.
              </p>
              <Button
                asChild
                size="lg"
                className="h-11 shrink-0 rounded-full bg-foreground px-6 text-background hover:bg-foreground/90"
              >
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
