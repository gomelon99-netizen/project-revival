import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Copy, Terminal } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import developersPreviewImg from "@/assets/images/relay_developers_redacted_us_1797850302599.jpg";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/developer")({
  head: () => ({
    meta: [
      { title: "Developers — Relay WhatsApp Messaging API v1 & Webhooks" },
      {
        name: "description",
        content:
          "Send WhatsApp messages and media, trigger AI replies, manage contacts, and receive HMAC-SHA256-signed webhooks through Relay's scoped REST API v1.",
      },
      { property: "og:title", content: "Developers — Relay WhatsApp Messaging API v1 & Webhooks" },
      {
        property: "og:description",
        content:
          "Scoped API keys, idempotent sends, signed real-time webhooks, request logs, and ready-made AI agent integration prompts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DeveloperPage,
});

/* ------------------------------------------------------------------ */

function CopyCodeBlock({ label, code, id }: { label: string; code: string; id: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(`${label} copied.`);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/50 px-4 py-2">
        <span className="min-w-0 truncate font-mono text-[11px] font-medium text-muted-foreground">
          {label}
        </span>
        <button
          type="button"
          id={id}
          onClick={() => void handleCopy()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
        >
          {copied ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/* ------------------------------------------------------------------ */

type EndpointTabId = "send" | "media" | "ai" | "read";

const ENDPOINT_TABS: {
  id: EndpointTabId;
  label: string;
  method: string;
  path: string;
  scope: string;
  summary: string;
  request: string;
  response: string;
  note?: string;
}[] = [
  {
    id: "send",
    label: "Send text",
    method: "POST",
    path: "/api/v1/messages/send",
    scope: "messages.send",
    summary:
      "Send a plain or multi-line WhatsApp text message (1–4,096 characters) to an E.164 phone number or JID. Supports Idempotency-Key for safe retries.",
    request: `{
  "phone_number_id": "YOUR_PHONE_NUMBER_ID",
  "to": "+254712345678",
  "type": "text",
  "message": "Your order #1042 has been confirmed.\\n\\nReply here anytime for updates."
}`,
    response: `{
  "success": true,
  "message_id": "3EB0BF26BB47D4648B9248",
  "status": "sent",
  "provider": "whatsapp_web",
  "phone_number_id": "YOUR_PHONE_NUMBER_ID",
  "to": "+254712345678"
}`,
    note: "Returns HTTP 409 human_takeover_active if a human agent currently owns or paused AI on that conversation.",
  },
  {
    id: "media",
    label: "Send media",
    method: "POST",
    path: "/api/v1/messages/media",
    scope: "messages.media.send",
    summary:
      "Send images, audio, or documents up to 5 MB using either a public HTTPS URL (media_url) or base64 data with mime_type.",
    request: `{
  "phone_number_id": "YOUR_PHONE_NUMBER_ID",
  "to": "+254712345678",
  "type": "image",
  "media_url": "https://example.com/receipt.jpg",
  "file_name": "receipt.jpg",
  "caption": "Here is your receipt for order #1042."
}`,
    response: `{
  "success": true,
  "message_id": "3EB03CF14AAB67FED8280C",
  "status": "sent",
  "provider": "whatsapp_web",
  "media_type": "image",
  "phone_number_id": "YOUR_PHONE_NUMBER_ID"
}`,
    note: "On WhatsApp Web connections, only image, audio, and document (max 5 MB) are supported. Video returns HTTP 400 unsupported_media_type.",
  },
  {
    id: "ai",
    label: "AI reply",
    method: "POST",
    path: "/api/v1/ai/respond",
    scope: "ai.invoke",
    summary:
      "Generate a draft reply, queue it for human review, or send directly through WhatsApp using your Relay AI agent rules.",
    request: `{
  "phone_number_id": "YOUR_PHONE_NUMBER_ID",
  "conversation_id": "00000000-0000-0000-0000-000000000000",
  "customer_message": "Where is my order #1042?",
  "instructions": "Keep it short and mention same-day delivery.",
  "mode": "suggest"
}`,
    response: `{
  "success": true,
  "data": {
    "status": "suggested",
    "reply": "Hi! Let me check order #1042 for you right away.",
    "sentiment": "neutral",
    "intent": "order_status",
    "escalate": false,
    "message_id": null
  }
}`,
    note: 'mode can be "suggest" (draft only), "workflow" (queue for review), or "send" (sends directly; requires conversation_id).',
  },
  {
    id: "read",
    label: "Read & contacts",
    method: "GET / POST",
    path: "/api/v1/{numbers,messages,contacts,conversations}",
    scope: "messages.read · contacts.read · contacts.write · conversations.read",
    summary:
      "Inspect linked WhatsApp numbers, query message history with filters, list/create contacts, and read conversation threads.",
    request: `GET /api/v1/numbers
GET /api/v1/messages?phone_number_id=...&recipient=...&status=&limit=25
GET /api/v1/messages/:messageId
GET /api/v1/contacts?search=jane&limit=50
POST /api/v1/contacts   { "phone_number_id": "...", "phone": "+254712345678", "name": "Jane Doe" }
GET /api/v1/conversations
GET /api/v1/conversations/:id/messages`,
    response: `{
  "success": true,
  "data": [
    {
      "id": "msg_uuid",
      "message_id": "3EB0BF26BB47D4648B9248",
      "conversation_id": "conv_uuid",
      "direction": "outgoing",
      "type": "text",
      "status": "delivered",
      "sent_at": "2026-12-21T10:00:00.000Z"
    }
  ],
  "pagination": { "limit": 25, "offset": 0, "total": 1 }
}`,
  },
];

/* ------------------------------------------------------------------ */

const SCOPES = [
  { name: "messages.send", desc: "Send text messages via POST /api/v1/messages/send." },
  { name: "messages.media.send", desc: "Send images, audio, and documents (up to 5 MB)." },
  { name: "messages.read", desc: "Query message logs and fetch single messages." },
  { name: "contacts.read", desc: "Search and list WhatsApp contacts." },
  { name: "contacts.write", desc: "Create or upsert contacts into your workspace." },
  { name: "conversations.read", desc: "List threads, read thread details, and fetch messages." },
  { name: "ai.invoke", desc: "Trigger AI reply drafts, review queues, or sends." },
];

const ERROR_ROWS = [
  {
    status: "400",
    code: "validation_error / invalid_recipient / unsupported_media_type",
    handling: "Fix the request payload, phone format, or media type. Do not retry unchanged.",
  },
  {
    status: "401",
    code: "missing_api_key / invalid_api_key / expired_api_key",
    handling: "Check Authorization header or rotate the key inside Developers → API Keys.",
  },
  {
    status: "403",
    code: "insufficient_scope / forbidden",
    handling: "Grant the required scope or number access to your API key before retrying.",
  },
  {
    status: "404",
    code: "connection_not_found / conversation_not_found",
    handling: "Verify the phone_number_id or conversation_id belongs to your account.",
  },
  {
    status: "409",
    code: "human_takeover_active",
    handling: "Respect the human lock. Do not auto-retry or bypass when a teammate owns the chat.",
  },
  {
    status: "409",
    code: "connection_unavailable",
    handling: "WhatsApp line is offline or reconnecting. Queue the job or reconnect via QR.",
  },
  {
    status: "413",
    code: "payload too large",
    handling: "Media exceeds the 5 MB limit. Compress or reject before calling the API.",
  },
  {
    status: "429",
    code: "rate_limit_exceeded / provider_rate_limited",
    handling: "Wait for the Retry-After header (seconds) and retry with the same Idempotency-Key.",
  },
  {
    status: "502",
    code: "send_failed / ai_error / empty_ai_reply",
    handling: "Upstream WhatsApp link or AI call failed. Log request_id and retry with backoff.",
  },
];

const WEBHOOK_HEADERS = `Content-Type: application/json
User-Agent: Relay-CustomerCare-Webhooks/1.0
X-CC-Event: message.received
X-CC-Delivery: <delivery_uuid>
X-CC-Event-Id: evt_msg_3EB0...
X-CC-Timestamp: 1797850000
X-CC-Signature: sha256=<64-char-hex-hmac-sha256>`;

const WEBHOOK_PAYLOAD = `{
  "id": "evt_msg_3EB0...",
  "type": "message.received",
  "created_at": "2026-12-21T10:00:00.000Z",
  "data": {
    "message_id": "3EB0...",
    "phone_number_id": "YOUR_PHONE_NUMBER_ID",
    "from": "+254712345678",
    "contact_name": "Jane Doe",
    "message_type": "text",
    "message": "Hello, I need help with my order.",
    "timestamp": "2026-12-21T09:59:59.000Z"
  }
}`;

const WEBHOOK_VERIFY_CODE = `import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyRelayWebhook(input: {
  rawBody: string;
  timestampHeader: string | null;
  signatureHeader: string | null;
  secret: string;
  toleranceSeconds?: number;
}): boolean {
  const { rawBody, timestampHeader, signatureHeader, secret, toleranceSeconds = 300 } = input;
  if (!timestampHeader || !signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - ts) > toleranceSeconds) return false;

  const expected =
    "sha256=" + createHmac("sha256", secret).update(\`\${timestampHeader}.\${rawBody}\`).digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHeader, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}`;

const DEV_FAQ: FaqItem[] = [
  {
    q: "Should I call the Relay API from browser code?",
    a: "No. API keys and webhook secrets must stay on your server (API routes, Edge Functions, or backend workers). Never expose them in VITE_* or NEXT_PUBLIC_* environment variables.",
  },
  {
    q: "How do I prevent duplicate WhatsApp messages on retries?",
    a: "Send an Idempotency-Key header (up to 128 characters) on POST send requests. Retrying with the same key returns the cached result with Idempotency-Replayed: true instead of sending twice.",
  },
  {
    q: "Which webhook events are dispatched live?",
    a: "message.received, message.sent (text send endpoint), message.delivered, message.read, message.failed, whatsapp.connected, whatsapp.disconnected, ai.response.generated, and ai.escalation.",
  },
  {
    q: "What happens if my webhook endpoint is down temporarily?",
    a: "Relay expects any HTTP 2xx within 10 seconds. Failed deliveries automatically retry with backoff: 1 minute, 5 minutes, 15 minutes, 1 hour, and 6 hours.",
  },
  {
    q: "Can I use AI coding agents to wire Relay into my own site?",
    a: "Yes. Inside the Developers portal there is an AI Prompts tab with detailed, copy-ready integration prompts tailored for Cursor, Lovable, Bolt, Antigravity, Claude Code, and v0 / Replit.",
  },
];

const JUMP_LINKS = [
  { href: "#overview", label: "Overview" },
  { href: "#auth", label: "Authentication" },
  { href: "#endpoints", label: "Endpoints" },
  { href: "#webhooks", label: "Webhooks" },
  { href: "#errors", label: "Error handling" },
  { href: "#prompts", label: "AI prompts" },
  { href: "#faq", label: "FAQ" },
];

/* ------------------------------------------------------------------ */

function DeveloperPage() {
  const [activeTab, setActiveTab] = useState<EndpointTabId>("send");
  const [baseUrl, setBaseUrl] = useState("https://your-relay-domain.com");
  const currentEndpoint = ENDPOINT_TABS.find((t) => t.id === activeTab) ?? ENDPOINT_TABS[0]!;

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setBaseUrl(window.location.origin);
    }
  }, []);

  const apiBase = `${baseUrl.replace(/\/+$/, "")}/api/v1`;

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
                  Relay Developers · Messaging API v1
                </p>
                <h1 className="mt-2 font-display text-[1.7rem] font-bold leading-[1.2] tracking-[-0.025em] text-foreground sm:text-[2.1rem]">
                  WhatsApp Messaging API built for{" "}
                  <span className="title-accent">production apps</span>
                </h1>
              </Reveal>

              <Reveal variant="left" immediate delay={140}>
                <p className="mt-4 max-w-2xl text-[15.5px] leading-[1.7] text-muted-foreground">
                  Relay turns your existing WhatsApp number into a scoped REST API and real-time
                  webhook stream. Send text and media, trigger AI agent replies, respect human
                  takeover locks, and inspect every request inside the Developers portal.
                </p>
              </Reveal>

              <Reveal variant="up" immediate delay={240}>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Button
                    asChild
                    size="lg"
                    className="h-11 rounded-full bg-foreground px-6 text-sm font-medium text-background hover:bg-foreground/90"
                  >
                    <Link to="/developers">
                      Open Developers portal
                      <ArrowRight className="ml-2 size-4" />
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="h-11 rounded-full border-border px-6 text-sm font-medium text-foreground hover:border-foreground"
                  >
                    <a href="#endpoints">Browse endpoints</a>
                  </Button>
                </div>
              </Reveal>
            </div>

            {/* Jump bar */}
            <Reveal variant="up" immediate delay={300}>
              <nav
                aria-label="Developer documentation sections"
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

            {/* Full-width portal preview */}
            <Reveal variant="scale" immediate delay={340} className="mt-8">
              <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-lift)]">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-secondary/60 px-4 py-2.5">
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                    relay / developers
                  </span>
                  <span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
                    Base URL: {apiBase}
                  </span>
                </div>
                <div className="overflow-hidden bg-background">
                  <img
                    src={developersPreviewImg}
                    alt="Relay Developers portal showing API v1 status linked to a US number, requests, webhook success rate, API keys, connected numbers, and usage chart"
                    referrerPolicy="no-referrer"
                    className="block h-auto w-full select-none object-cover object-left-top"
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
                Go live in <span className="title-accent">three steps</span>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                No Meta Business API migration required. Connect the line you already run and ship
                from your own backend.
              </p>
            </Reveal>

            <ol className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-3 md:gap-10">
              {[
                {
                  n: "01",
                  title: "Connect your WhatsApp number",
                  desc: "Link your phone via QR code in Relay and copy your phone_number_id from Connected Numbers.",
                },
                {
                  n: "02",
                  title: "Generate a scoped API key",
                  desc: "Create a key inside Developers → API Keys with only the exact permissions your app needs.",
                },
                {
                  n: "03",
                  title: "Call /api/v1 & receive webhooks",
                  desc: "Send messages with Idempotency-Key protection and verify signed events on your HTTPS webhook URL.",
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

        {/* Authentication & Scopes */}
        <section
          id="auth"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
              <Reveal variant="left" className="min-w-0">
                <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                  Authentication, <span className="title-accent">headers & scopes</span>
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                  Pass your server-only API key using either{" "}
                  <code className="font-mono text-xs text-foreground">Authorization: Bearer</code>{" "}
                  or <code className="font-mono text-xs text-foreground">x-api-key</code>. Every
                  response includes rate-limit headers so your client can back off accurately.
                </p>

                <dl className="mt-6 divide-y divide-border border-y border-border">
                  {SCOPES.map((scope) => (
                    <div key={scope.name} className="py-3">
                      <dt className="font-mono text-xs font-medium text-foreground">
                        {scope.name}
                      </dt>
                      <dd className="mt-0.5 text-xs text-muted-foreground">{scope.desc}</dd>
                    </div>
                  ))}
                </dl>
              </Reveal>

              <Reveal variant="right" delay={100} className="min-w-0 space-y-4">
                <CopyCodeBlock
                  id="copy-curl-example"
                  label="Quick start · cURL"
                  code={`curl -X POST "${apiBase}/messages/send" \\
  -H "Authorization: Bearer $RELAY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: order-1042-confirm" \\
  -d '{
    "phone_number_id": "YOUR_PHONE_NUMBER_ID",
    "to": "+254712345678",
    "type": "text",
    "message": "Your order #1042 is confirmed!"
  }'`}
                />

                <div className="rounded-xl border border-border bg-secondary/40 p-5">
                  <p className="text-xs font-semibold text-foreground">
                    Headers returned on every response
                  </p>
                  <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
                    <li>
                      <code className="font-mono text-foreground">RateLimit-Limit</code> — maximum
                      requests per minute for the key
                    </li>
                    <li>
                      <code className="font-mono text-foreground">RateLimit-Remaining</code> —
                      remaining requests in the current window
                    </li>
                    <li>
                      <code className="font-mono text-foreground">RateLimit-Reset</code> — seconds
                      until the rate-limit window resets
                    </li>
                    <li>
                      <code className="font-mono text-foreground">Retry-After</code> — seconds to
                      wait on HTTP 429
                    </li>
                    <li>
                      <code className="font-mono text-foreground">Idempotency-Replayed</code> —{" "}
                      <code className="font-mono">true</code> when a cached response is returned
                    </li>
                  </ul>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* Interactive Endpoints */}
        <section
          id="endpoints"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary/35 py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="up" className="max-w-xl">
              <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                Core API endpoints & <span className="title-accent">payloads</span>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Switch between endpoints to inspect exact request schemas, response payloads, and
                required scopes.
              </p>
            </Reveal>

            <div
              role="tablist"
              aria-label="API endpoints"
              className="mt-7 flex max-w-full flex-wrap gap-1 border-b border-border pb-2"
            >
              {ENDPOINT_TABS.map((tab) => {
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "cursor-pointer whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors",
                      active
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-background hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div key={currentEndpoint.id} className="rise mt-6 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                  <span className="shrink-0 font-mono text-xs font-semibold text-primary">
                    {currentEndpoint.method}
                  </span>
                  <code className="break-all font-mono text-sm font-medium text-foreground">
                    {currentEndpoint.path}
                  </code>
                </div>
                <span className="break-all font-mono text-[11px] text-muted-foreground">
                  Scope: {currentEndpoint.scope}
                </span>
              </div>

              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
                {currentEndpoint.summary}
              </p>

              <div className="grid gap-4 lg:grid-cols-2">
                <CopyCodeBlock
                  id={`copy-req-${currentEndpoint.id}`}
                  label="Request"
                  code={currentEndpoint.request}
                />
                <CopyCodeBlock
                  id={`copy-res-${currentEndpoint.id}`}
                  label="Response (HTTP 200)"
                  code={currentEndpoint.response}
                />
              </div>

              {currentEndpoint.note && (
                <p className="rounded-lg border border-border bg-background px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  {currentEndpoint.note}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Webhooks */}
        <section
          id="webhooks"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="left" className="max-w-2xl">
              <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                Signed real-time <span className="title-accent">webhooks</span>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Expose a public HTTPS POST endpoint and return HTTP 2xx within 10 seconds. Always
                verify the raw request body with HMAC-SHA256 and deduplicate events on{" "}
                <code className="font-mono text-xs text-foreground">X-CC-Event-Id</code>.
              </p>
            </Reveal>

            <div className="mt-8 grid gap-4 lg:grid-cols-2">
              <Reveal variant="left" delay={80} className="min-w-0 space-y-4">
                <CopyCodeBlock
                  id="copy-wh-headers"
                  label="Headers sent by Relay"
                  code={WEBHOOK_HEADERS}
                />
                <CopyCodeBlock
                  id="copy-wh-payload"
                  label="Example payload · message.received"
                  code={WEBHOOK_PAYLOAD}
                />
              </Reveal>

              <Reveal variant="right" delay={120} className="min-w-0">
                <CopyCodeBlock
                  id="copy-wh-verify"
                  label="Node.js / TypeScript HMAC verification"
                  code={WEBHOOK_VERIFY_CODE}
                />
              </Reveal>
            </div>
          </div>
        </section>

        {/* Error Handling Matrix */}
        <section
          id="errors"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary/35 py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="up" className="max-w-2xl">
              <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                Consistent error envelope & <span className="title-accent">retry rules</span>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Every error returns{" "}
                <code className="font-mono text-xs text-foreground">
                  {"{ success: false, error: { code, message, request_id } }"}
                </code>{" "}
                so your server can handle failures predictably and log trace IDs.
              </p>
            </Reveal>

            <Reveal variant="up" delay={100} className="mt-8 min-w-0">
              <div className="min-w-0 overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-border bg-secondary/50 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">HTTP</th>
                      <th className="px-4 py-3 font-medium">Error code</th>
                      <th className="px-4 py-3 font-medium">Recommended handling</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {ERROR_ROWS.map((row) => (
                      <tr key={`${row.status}-${row.code}`}>
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums text-foreground">
                          {row.status}
                        </td>
                        <td className="px-4 py-3 font-mono text-foreground">{row.code}</td>
                        <td className="px-4 py-3 leading-relaxed text-muted-foreground">
                          {row.handling}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
          </div>
        </section>

        {/* AI Prompts callout */}
        <section
          id="prompts"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="scale">
              <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-secondary/40 p-7 sm:p-10 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Terminal className="size-4 text-foreground" />
                    <span>Built into the Developers portal</span>
                  </div>
                  <h2 className="mt-2 font-display text-[1.3rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.55rem]">
                    Copy ready-made integration prompts for your{" "}
                    <span className="title-accent">AI coding tool</span>
                  </h2>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted-foreground">
                    Grab complete, pre-filled specs for Cursor, Lovable, Bolt, Antigravity, Claude
                    Code, and v0 / Replit—including every payload, error code, retry rule, typed
                    fetch wrapper, and webhook verification helper.
                  </p>
                </div>
                <Button
                  asChild
                  size="lg"
                  className="h-11 shrink-0 rounded-full bg-foreground px-6 text-sm font-medium text-background hover:bg-foreground/90"
                >
                  <Link to="/developers">
                    Open AI Prompts
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Developer FAQ */}
        <section
          id="faq"
          className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-20"
        >
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.4fr] lg:gap-16">
              <Reveal variant="left">
                <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                  Developer <span className="title-accent">FAQ</span>
                </h2>
                <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
                  Quick answers on keys, idempotency, retries, and webhook security.
                </p>
              </Reveal>
              <Reveal variant="right" delay={100}>
                <FaqList items={DEV_FAQ} />
              </Reveal>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="overflow-x-clip bg-background pb-16 pt-2 sm:pb-20">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="scale">
              <div className="rounded-2xl bg-foreground px-6 py-12 text-background sm:px-12 sm:py-14">
                <div className="flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
                  <div className="max-w-xl">
                    <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-background sm:text-[1.6rem]">
                      Start sending from your connected{" "}
                      <span className="title-accent-invert">WhatsApp line</span> today.
                    </h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-background/75">
                      Sign in to create your first scoped API key, configure webhooks, and test
                      requests with full logs.
                    </p>
                  </div>
                  <Button
                    asChild
                    size="lg"
                    className="h-11 shrink-0 rounded-full bg-background px-6 text-sm font-medium text-foreground hover:bg-background/90"
                  >
                    <Link to="/developers">
                      Open Developers portal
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
