import { useQuery } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchConnectedNumbersDirect } from "@/lib/developer/queries";
import { cn } from "@/lib/utils";

type AgentToolId = "cursor" | "lovable" | "bolt" | "antigravity" | "claude" | "v0";
type UseCaseId = "full" | "otp" | "text" | "media" | "webhooks" | "ai";

const AGENT_TOOLS: {
  id: AgentToolId;
  label: string;
  whereToPaste: string;
  styleNote: string;
}[] = [
  {
    id: "cursor",
    label: "Cursor",
    whereToPaste: "Paste into Cursor Composer / Agent chat (Cmd/Ctrl+I).",
    styleNote:
      "Full multi-file TypeScript spec with typed client wrapper, error classes, webhook verifier, and tests.",
  },
  {
    id: "lovable",
    label: "Lovable",
    whereToPaste:
      "Paste into Lovable chat. Store keys in Lovable → Secrets (never in browser code).",
    styleNote:
      "Tailored for Supabase Edge Functions / server functions, RLS-safe UI triggers, and Lovable Secrets.",
  },
  {
    id: "bolt",
    label: "Bolt",
    whereToPaste: "Paste into Bolt.new prompt box.",
    styleNote:
      "Full-stack Bolt specification with server proxy routes, env vars, error display, and test UI.",
  },
  {
    id: "antigravity",
    label: "Antigravity",
    whereToPaste: "Paste into Antigravity Agent prompt.",
    styleNote:
      "Complete plan-implement-verify brief covering API client, all payloads, error matrix, webhooks, and tests.",
  },
  {
    id: "claude",
    label: "Claude Code",
    whereToPaste: "Paste into Claude Code CLI in your target project directory.",
    styleNote:
      "Strict engineering spec with module boundaries, complete error table, timing-safe HMAC, and verification commands.",
  },
  {
    id: "v0",
    label: "v0 / Replit",
    whereToPaste: "Paste into v0.dev or Replit Agent prompt.",
    styleNote:
      "End-to-end backend route handlers, webhook endpoint, full error handling, and clean test UI.",
  },
];

const USE_CASES: { id: UseCaseId; label: string }[] = [
  { id: "full", label: "Full integration" },
  { id: "otp", label: "Auth OTPs" },
  { id: "text", label: "Send text" },
  { id: "media", label: "Send media" },
  { id: "webhooks", label: "Webhook receiver" },
  { id: "ai", label: "AI reply trigger" },
];

function buildReferenceSections(
  useCase: UseCaseId,
  baseUrl: string,
  phoneNumberId: string,
): string {
  const apiBase = `${baseUrl.replace(/\/+$/, "")}/api/v1`;

  const authAndHeaders = `## 1. Authentication, Headers & Environment Variables
- **API Base URL:** \`${apiBase}\`
- **Auth header (pick one):**
  - \`Authorization: Bearer \${process.env.RELAY_API_KEY}\`
  - OR \`x-api-key: \${process.env.RELAY_API_KEY}\`
- **Content-Type:** \`application/json\`
- **Optional idempotency header (on POST sends):** \`Idempotency-Key: <unique-id-up-to-128-chars>\`
  - Retrying with the same key returns the cached response with header \`Idempotency-Replayed: true\`.
- **Rate-limit headers returned on every response:**
  - \`RateLimit-Limit\` — max requests/min for this API key
  - \`RateLimit-Remaining\` — remaining requests in the current window
  - \`RateLimit-Reset\` — seconds until window resets
  - \`Retry-After\` — seconds to wait before retrying (included on HTTP 429)
- **Server-only env vars (NEVER put in \`VITE_*\`, \`NEXT_PUBLIC_*\`, client bundles, git, or logs):**
  \`\`\`env
  RELAY_API_BASE_URL=${apiBase}
  RELAY_API_KEY=cc_live_your_api_key_here
  RELAY_PHONE_NUMBER_ID=${phoneNumberId}
  RELAY_WEBHOOK_SECRET=whsec_your_webhook_secret_here
  \`\`\`
- **Phone normalization:** Accept local or international input and normalize recipients to E.164 (e.g. \`+254712345678\`) or WhatsApp JID (\`254712345678@s.whatsapp.net\` / \`...@g.us\`).
- **Recommended client timeout:** 20s for text/reads, 35s for media uploads, 45s for AI responses.`;

  const errorHandling = `## Error Handling Matrix & Retry Policy
Every error from Relay follows this exact JSON envelope:
\`\`\`json
{
  "success": false,
  "error": {
    "code": "error_code_here",
    "message": "Human-readable explanation.",
    "request_id": "req_xxxxxxxxxxxxxxxxxxxx"
  }
}
\`\`\`

Always throw/return a typed error preserving \`status\`, \`code\`, \`message\`, \`requestId\`, and \`retryAfterSeconds\`:

| HTTP | Error \`code\` | Meaning | Recommended Handling |
| --- | --- | --- | --- |
| 400 | \`invalid_json\` | Body is not valid JSON | Fix serialization; do NOT retry |
| 400 | \`validation_error\` | Schema validation failed (missing/invalid field) | Surface field error; do NOT retry |
| 400 | \`invalid_recipient\` / \`invalid_phone\` | Recipient phone or JID invalid | Prompt user to fix phone number |
| 400 | \`unsupported_media_type\` | \`video\` requested on WhatsApp Web connection | Reject before sending; allow only \`image\`, \`audio\`, \`document\` |
| 400 | \`invalid_media_url\` / \`missing_media\` | Media URL blocked/failed or missing \`data\`+\`mime_type\` | Use a public HTTPS URL (no redirects/private IPs) or base64 |
| 400 | \`missing_context\` / \`conversation_required\` | AI call lacks \`conversation_id\`/\`customer_message\`, or send mode lacks \`conversation_id\` | Supply required fields; do NOT retry |
| 401 | \`missing_api_key\` / \`invalid_api_key\` | Key missing, malformed, or revoked | Alert admin / fail fast; do NOT retry |
| 401 | \`expired_api_key\` | Key passed its expiration date | Rotate key in Developers → API Keys |
| 403 | \`insufficient_scope\` / \`forbidden\` | Key lacks required scope or number access | Show required scope to admin; do NOT retry |
| 404 | \`connection_not_found\` / \`conversation_not_found\` / \`not_found\` | Resource missing or owned by another account | Refresh numbers/IDs; do NOT retry |
| 409 | \`human_takeover_active\` | A human agent owns or paused AI on this chat | Respect the lock! Never force-bypass; queue or notify agent |
| 409 | \`connection_unavailable\` | WhatsApp line is disconnected/reconnecting | Queue/retry later or alert admin to reconnect QR |
| 413 | \`invalid_media_url\` / payload too large | Media exceeds the **5 MB** cap | Compress or reject file before calling API |
| 429 | \`rate_limit_exceeded\` / \`provider_rate_limited\` | Key or WhatsApp send limit hit | **Retry after \`Retry-After\` header** (with jitter) |
| 500 | \`auth_error\` / \`query_error\` / \`save_error\` | Server/database error | Retry up to 2x with backoff (keep same \`Idempotency-Key\`) |
| 502 | \`send_failed\` / \`ai_error\` / \`empty_ai_reply\` | WhatsApp link service or AI upstream failed | Log \`request_id\`; retry with backoff + \`Idempotency-Key\` |
| 503 | \`developer_schema_missing\` | Relay DB schema not initialized | Surface config error; do NOT hammer endpoint |

**Network / timeout errors:** Treat aborted fetches (\`AbortError\`) on POST sends as *unknown delivery* — retry only with the **same \`Idempotency-Key\`** so the message is never sent twice.`;

  const textEndpoint = `## Send Text Message
- **Endpoint:** \`POST ${apiBase}/messages/send\`
- **Required scope:** \`messages.send\`
- **Request schema:**
  - \`phone_number_id\` (uuid, required)
  - \`to\` (string, 7–120 chars, required — E.164 or JID)
  - \`type\` (\`"text"\`, optional, defaults to \`"text"\`)
  - \`message\` (string, 1–4096 chars, required)
- **Request body:**
\`\`\`json
{
  "phone_number_id": "${phoneNumberId}",
  "to": "+254712345678",
  "type": "text",
  "message": "Hello! Your order #1042 has been confirmed.\\n\\nTrack it in your account."
}
\`\`\`
- **Success response (HTTP 200):**
\`\`\`json
{
  "success": true,
  "message_id": "3EB0BF26BB47D4648B9248",
  "status": "sent",
  "provider": "whatsapp_web",
  "phone_number_id": "${phoneNumberId}",
  "to": "+254712345678"
}
\`\`\`
- **Important:** Check HTTP 409 \`human_takeover_active\` (chat is owned by a human agent) and pass \`Idempotency-Key\` on retries.`;

  const mediaEndpoint = `## Send Media Message
- **Endpoint:** \`POST ${apiBase}/messages/media\`
- **Required scope:** \`messages.media.send\`
- **Provider limits:** Supports \`image\`, \`audio\`, and \`document\` up to **5 MB**. \`video\` is **NOT supported** and returns \`400 unsupported_media_type\`.
- **Request schema:**
  - \`phone_number_id\` (uuid, required)
  - \`to\` (string, 7–120 chars, required)
  - \`type\` (\`"image" | "audio" | "document"\`, required)
  - \`media_url\` (public HTTPS URL, max 2000 chars, no redirects/private IPs) **OR** \`data\` (base64 string, max ~5 MB decoded) + \`mime_type\` (required when using \`data\`)
  - \`file_name\` (optional, max 180 chars)
  - \`caption\` (optional, max 1024 chars)
- **Example request (URL):**
\`\`\`json
{
  "phone_number_id": "${phoneNumberId}",
  "to": "+254712345678",
  "type": "image",
  "media_url": "https://example.com/receipt.jpg",
  "file_name": "receipt.jpg",
  "caption": "Here is your receipt."
}
\`\`\`
- **Example request (base64):**
\`\`\`json
{
  "phone_number_id": "${phoneNumberId}",
  "to": "+254712345678",
  "type": "document",
  "data": "<BASE64_ENCODED_FILE_BYTES>",
  "mime_type": "application/pdf",
  "file_name": "invoice-1042.pdf",
  "caption": "Invoice #1042 attached."
}
\`\`\`
- **Success response (HTTP 200):**
\`\`\`json
{
  "success": true,
  "message_id": "3EB03CF14AAB67FED8280C",
  "status": "sent",
  "provider": "whatsapp_web",
  "media_type": "image",
  "phone_number_id": "${phoneNumberId}"
}
\`\`\`
- **Tip:** Validate file size (<= 5 MB) and MIME type on your server before encoding/sending. Never log raw base64 \`data\`.`;

  const aiEndpoint = `## Trigger AI Agent Reply
- **Endpoint:** \`POST ${apiBase}/ai/respond\`
- **Required scope:** \`ai.invoke\`
- **Request schema:**
  - \`phone_number_id\` (uuid, optional)
  - \`conversation_id\` (uuid, optional — **required** when \`mode: "send"\` or \`mode: "workflow"\`)
  - \`customer_message\` (string, 1–4000 chars, optional — required if no \`conversation_id\`)
  - \`instructions\` (string, max 1000 chars, optional extra prompt guidance)
  - \`mode\` (\`"suggest" | "send" | "workflow"\`, default \`"suggest"\`):
    - \`"suggest"\`: generates draft reply only (safe, does not send)
    - \`"send"\`: generates and sends directly to WhatsApp (blocked with HTTP 409 if \`human_takeover_active\`)
    - \`"workflow"\`: saves draft into the Relay agent queue for human review
- **Request body:**
\`\`\`json
{
  "phone_number_id": "${phoneNumberId}",
  "conversation_id": "00000000-0000-0000-0000-000000000000",
  "customer_message": "Where is my order #1042?",
  "instructions": "Keep it short and mention same-day Nairobi delivery.",
  "mode": "suggest"
}
\`\`\`
- **Success response (HTTP 200):**
\`\`\`json
{
  "success": true,
  "data": {
    "status": "suggested",
    "reply": "Hi! Let me check order #1042 for you right away.",
    "sentiment": "neutral",
    "intent": "order_status",
    "escalate": false,
    "message_id": null
  }
}
\`\`\`
- **Note:** \`data.status\` is \`"suggested"\`, \`"sent"\` (with \`message_id\`), \`"queued_suggestion"\`, or \`"escalated"\`. When \`escalate: true\`, Relay may also dispatch \`ai.escalation\`.`;

  const otpEndpoint = `## WhatsApp Auth OTP Delivery
Generate, hash, store, and verify OTP codes inside **your application's own backend**. Call Relay solely to deliver the OTP code over WhatsApp.
- **Endpoint:** \`POST ${apiBase}/otp/send\` (required scope: \`otp.send\` or \`messages.send\`)
- **Request schema:**
  - \`phone_number_id\` (uuid or \`"sandbox"\`, optional — defaults to \`"sandbox"\`)
  - \`to\` (string, required — E.164 phone number)
  - \`code\` (string, 4–16 chars, required — OTP generated by your backend)
  - \`purpose\` (\`"auth" | "login" | "signup" | "reset_password" | "transaction" | "custom"\`, optional)
  - \`app_name\` (string, optional), \`expiry_minutes\` (1–30, optional — wording shown in WhatsApp message), \`template\` (optional custom wording containing \`{{code}}\`)
- **Request body:**
\`\`\`json
{
  "phone_number_id": "${phoneNumberId}",
  "to": "+254712345678",
  "code": "482910",
  "purpose": "login",
  "app_name": "Acme App",
  "expiry_minutes": 10
}
\`\`\`
- **Success response (HTTP 200):** returns \`{ success: true, message_id, to, purpose, app_name, sender_kind }\`.
- **Verification:** Perform OTP comparison (\`crypto.timingSafeEqual\`), expiry, and attempt lockouts on your own backend.`;

  const readEndpoints = `## Read, Contacts, Numbers & Conversations Endpoints
- **List connected numbers:** \`GET ${apiBase}/numbers\` (and \`GET ${apiBase}/numbers/:id\`)
- **List messages:** \`GET ${apiBase}/messages?phone_number_id=&recipient=&message_id=&status=&from=&to=&limit=25&offset=0\` (scope: \`messages.read\`, max \`limit=100\`)
  - Returns: \`{ success, data: [{ id, message_id, conversation_id, phone_number_id, chat_jid, contact_name, direction, type, content, status, sent_at }], pagination }\`
- **Get single message:** \`GET ${apiBase}/messages/:messageId\` (scope: \`messages.read\`)
- **List contacts:** \`GET ${apiBase}/contacts?search=&limit=50&offset=0\` (scope: \`contacts.read\`)
- **Create/upsert contact:** \`POST ${apiBase}/contacts\` (scope: \`contacts.write\`)
  - Body: \`{ "phone_number_id": "${phoneNumberId}", "phone": "+254712345678", "name": "Jane Doe" }\`
- **List conversations:** \`GET ${apiBase}/conversations\` (scope: \`conversations.read\`)
- **Get conversation:** \`GET ${apiBase}/conversations/:id\` (scope: \`conversations.read\`)
- **Get conversation messages:** \`GET ${apiBase}/conversations/:id/messages\` (scope: \`conversations.read\`)`;

  const webhookSpec = `## Incoming Webhooks (Verification, Payloads & Retries)
Expose a public **HTTPS \`POST\`** endpoint (e.g. \`/api/webhooks/relay\`). Return any **HTTP 2xx within 10 seconds**.

### Headers Sent by Relay
\`\`\`http
Content-Type: application/json
User-Agent: Relay-CustomerCare-Webhooks/1.0
X-CC-Event: message.received
X-CC-Delivery: <delivery_uuid>
X-CC-Event-Id: evt_msg_3EB0...
X-CC-Timestamp: 1797850000
X-CC-Signature: sha256=<64-char-hex-hmac-sha256>
\`\`\`

### Live Event Payloads
1. **\`message.received\`**
\`\`\`json
{
  "id": "evt_msg_3EB0...",
  "type": "message.received",
  "created_at": "2026-12-21T10:00:00.000Z",
  "data": {
    "message_id": "3EB0...",
    "phone_number_id": "${phoneNumberId}",
    "from": "+254712345678",
    "contact_name": "Jane Doe",
    "message_type": "text",
    "message": "Hello, I need help with my order.",
    "timestamp": "2026-12-21T09:59:59.000Z"
  }
}
\`\`\`
2. **\`message.sent\`** (from \`/api/v1/messages/send\`) / **\`message.delivered\`** / **\`message.read\`** / **\`message.failed\`**
\`\`\`json
{
  "id": "evt_st_3EB0_delivered",
  "type": "message.delivered",
  "created_at": "2026-12-21T10:00:04.000Z",
  "data": {
    "message_id": "3EB0...",
    "phone_number_id": "${phoneNumberId}",
    "status": "delivered"
  }
}
\`\`\`
3. **\`whatsapp.connected\`** / **\`whatsapp.disconnected\`**
\`\`\`json
{
  "id": "evt_...",
  "type": "whatsapp.disconnected",
  "created_at": "2026-12-21T10:05:00.000Z",
  "data": {
    "phone_number_id": "${phoneNumberId}",
    "phone_number": "254712345678",
    "status": "disconnected",
    "detail": "Connection closed"
  }
}
\`\`\`
4. **\`ai.response.generated\`** / **\`ai.escalation\`**
\`\`\`json
{
  "id": "evt_...",
  "type": "ai.response.generated",
  "created_at": "2026-12-21T10:00:10.000Z",
  "data": {
    "conversation_id": "00000000-0000-0000-0000-000000000000",
    "mode": "suggest",
    "status": "suggested",
    "sentiment": "neutral",
    "intent": "order_status",
    "escalate": false
  }
}
\`\`\`

### Mandatory HMAC-SHA256 Verification (Raw Body!)
\`\`\`ts
import { createHmac, timingSafeEqual } from "node:crypto";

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
}
\`\`\`

### Webhook Edge Cases & Retry Behavior
- **Always read the RAW body** (\`await request.text()\`) *before* calling \`JSON.parse\`.
- **Verify signature first:** return HTTP \`401\` if missing, malformed, stale (> 300s), or mismatched.
- **Deduplicate on \`X-CC-Event-Id\`:** store processed event IDs (unique constraint/cache) and return \`200\` without re-running side effects on duplicates.
- **Keep handler fast (< 10s):** enqueue slow work (DB calls, emails, AI jobs) asynchronously and return \`200 { received: true }\` promptly.
- **Relay retry schedule on non-2xx/timeout:** \`1 min -> 5 min -> 15 min -> 1 hour -> 6 hours\` (up to account max attempts).
- **Security:** Reject payloads > 256 KB, never log \`X-CC-Signature\` or \`RELAY_WEBHOOK_SECRET\`, and handle unknown future \`type\` values by returning \`200\`.`;

  const clientSkeleton = `## Recommended Typed Error & Fetch Wrapper Pattern
\`\`\`ts
export class RelayApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public requestId?: string,
    public retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "RelayApiError";
  }
}

export async function relayFetch<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number; idempotencyKey?: string } = {},
): Promise<T> {
  const baseUrl = process.env.RELAY_API_BASE_URL?.replace(/\\/+$/, "");
  const apiKey = process.env.RELAY_API_KEY;
  if (!baseUrl || !apiKey) {
    throw new RelayApiError(500, "missing_env", "RELAY_API_BASE_URL and RELAY_API_KEY must be set on the server.");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", \`Bearer \${apiKey}\`);
  headers.set("Content-Type", "application/json");
  if (init.idempotencyKey) headers.set("Idempotency-Key", init.idempotencyKey);

  const response = await fetch(\`\${baseUrl}\${path}\`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "") || undefined;
    throw new RelayApiError(
      response.status,
      payload?.error?.code ?? "http_error",
      payload?.error?.message ?? \`Relay API request failed (HTTP \${response.status}).\`,
      payload?.error?.request_id,
      retryAfter,
    );
  }
  return payload as T;
}
\`\`\``;

  if (useCase === "otp") {
    return `${authAndHeaders}\n\n${otpEndpoint}\n\n${clientSkeleton}\n\n${errorHandling}`;
  }
  if (useCase === "text") {
    return `${authAndHeaders}\n\n${textEndpoint}\n\n${clientSkeleton}\n\n${errorHandling}`;
  }
  if (useCase === "media") {
    return `${authAndHeaders}\n\n${mediaEndpoint}\n\n${clientSkeleton}\n\n${errorHandling}`;
  }
  if (useCase === "webhooks") {
    return `${authAndHeaders}\n\n${webhookSpec}`;
  }
  if (useCase === "ai") {
    return `${authAndHeaders}\n\n${aiEndpoint}\n\n${clientSkeleton}\n\n${errorHandling}`;
  }
  return `${authAndHeaders}\n\n${otpEndpoint}\n\n${textEndpoint}\n\n${mediaEndpoint}\n\n${aiEndpoint}\n\n${readEndpoints}\n\n${webhookSpec}\n\n${clientSkeleton}\n\n${errorHandling}`;
}

function buildAgentPrompt(
  tool: AgentToolId,
  useCase: UseCaseId,
  baseUrl: string,
  phoneNumberId: string,
): string {
  const details = buildReferenceSections(useCase, baseUrl, phoneNumberId);

  const scopeTitle: Record<UseCaseId, string> = {
    full: "complete Relay WhatsApp Messaging, OTP Auth & Webhook integration",
    otp: "Relay WhatsApp Auth OTP send/verify integration for signup, login & password reset",
    text: "Relay WhatsApp text messaging integration",
    media: "Relay WhatsApp media messaging integration (image, audio, document <= 5 MB)",
    webhooks: "Relay signed WhatsApp webhook receiver",
    ai: "Relay AI agent reply trigger integration",
  };

  const relayIntro = `## About Relay (Read First)
**Relay** is a WhatsApp messaging and AI customer-care platform that lets apps send, receive, and automate WhatsApp conversations through a connected WhatsApp Business/personal line — without building or hosting a WhatsApp protocol layer yourself.

What Relay handles for your app:
- **Connected WhatsApp gateway:** Links a phone number via QR code and manages the live connection, reconnects, and message delivery.
- **Scoped REST Messaging API (\`/api/v1/*\`):** Send text messages, media (\`image\`, \`audio\`, \`document\` up to 5 MB), manage contacts, read conversations/message history, and trigger AI replies using scoped API keys and \`Idempotency-Key\` protection.
- **AI Agent Engine & Human Handoff:** Drafts, queues, or sends AI replies while respecting human takeover locks (returning HTTP \`409 human_takeover_active\` whenever a human agent owns a chat).
- **Signed Real-Time Webhooks:** Pushes HMAC-SHA256-signed HTTPS events to your backend for incoming messages (\`message.received\`), delivery statuses (\`message.sent\`, \`delivered\`, \`read\`, \`failed\`), line status (\`whatsapp.connected\`, \`disconnected\`), and AI events (\`ai.response.generated\`, \`ai.escalation\`).
- **Safety & Observability:** Enforces per-key scopes, rate limits, request IDs, and API request/response logs in the Developers Portal.`;

  const securityRules = `## Non-Negotiable Security & Quality Rules
- Never expose \`RELAY_API_KEY\` or \`RELAY_WEBHOOK_SECRET\` in client bundles, frontend state, URL query strings, or \`VITE_*\`/\`NEXT_PUBLIC_*\` env vars.
- Never log authorization headers, API keys, webhook secrets, raw base64 media bytes, or plaintext OTP/customer message bodies.
- Validate all incoming API and webhook inputs (use Zod or equivalent schema validation).
- Add empty placeholder entries to \`.env.example\` only — never commit real credentials.`;

  switch (tool) {
    case "cursor":
      return `${relayIntro}

## Your Task
Wire a production-grade ${scopeTitle[useCase]} into this repository using clean, strictly typed TypeScript.

${details}

${securityRules}

## Step-by-Step Implementation Tasks for Cursor
1. Detect this repo's framework (Next.js App Router, Vite + Express, TanStack Start, Node, etc.) and match existing folder and error conventions.
2. Add placeholder env vars to \`.env.example\`.
3. Create a server-only API client module (e.g. \`src/lib/relay-whatsapp.server.ts\`) exporting \`RelayApiError\`, \`relayFetch\`, phone normalization (E.164), and typed helper functions for every endpoint included above.
4. Create server route handler(s) implementing request validation, \`Idempotency-Key\` forwarding, HTTP 403/409/429 handling, and (if webhooks included) raw-body HMAC-SHA256 verification + \`X-CC-Event-Id\` deduplication.
5. Add focused unit tests covering phone normalization, error mapping (401/403/409/429/502), and webhook signature verification (valid, tampered body, expired timestamp, wrong prefix).
6. Run typecheck, tests, and build. Finish by listing files created and the exact env vars + webhook URL I need to configure.`;

    case "lovable":
      return `${relayIntro}

## Your Task
Integrate a production-grade ${scopeTitle[useCase]} into this Lovable app safely without breaking existing features or migrations.

${details}

${securityRules}

## Step-by-Step Instructions for Lovable
1. Keep ALL Relay calls inside server-side functions or Supabase Edge Functions — never call Relay from browser code.
2. Store \`RELAY_API_BASE_URL\`, \`RELAY_API_KEY\`, \`RELAY_PHONE_NUMBER_ID\`, and \`RELAY_WEBHOOK_SECRET\` in **Lovable Secrets**. If any secret is missing, clearly tell me which one to add.
3. Implement typed error handling matching the Error Handling Matrix above (especially \`409 human_takeover_active\`, \`429 rate_limit_exceeded\` using \`Retry-After\`, \`403 insufficient_scope\`, and \`400 unsupported_media_type\`).
4. For webhooks, read the raw request body via \`request.text()\`, verify \`X-CC-Signature\` + \`X-CC-Timestamp\` with timing-safe HMAC-SHA256, deduplicate on \`X-CC-Event-Id\`, return HTTP 200 within 10s, and store/process events cleanly.
5. Add a clean, minimal UI screen matching this project's design system so I can test calls and inspect returned \`message_id\`, status, or error \`code\`/\`request_id\`.
6. Do not modify existing auto-generated files or unrelated working flows.`;

    case "bolt":
      return `${relayIntro}

## Your Task
Build and wire a complete, production-ready ${scopeTitle[useCase]} into this Bolt workspace.

${details}

${securityRules}

## Requirements for Bolt
1. Implement server-side proxy route(s) reading \`process.env.RELAY_API_BASE_URL\`, \`process.env.RELAY_API_KEY\`, \`process.env.RELAY_PHONE_NUMBER_ID\`, and \`process.env.RELAY_WEBHOOK_SECRET\`.
2. Add the \`RelayApiError\` class and \`relayFetch\` helper with request timeouts, \`Idempotency-Key\` support, and complete status-code handling (400/401/403/404/409/413/429/500/502/503).
3. If webhooks are included, create \`POST /api/webhooks/relay\` reading the raw request body, verifying \`X-CC-Signature\` with HMAC-SHA256 and \`timingSafeEqual\`, enforcing the 5-minute timestamp window, deduplicating \`X-CC-Event-Id\`, and returning HTTP 200 quickly.
4. Build a clean test UI inside the app to trigger requests, see exact returned JSON (\`message_id\`, \`status\`, \`provider\`), and display actionable error messages including \`error.code\` and \`error.request_id\`.
5. Update \`.env.example\` with empty placeholders and verify the project builds cleanly.`;

    case "antigravity":
      return `${relayIntro}

## Your Task
Act as a senior software engineer and implement a complete, tested ${scopeTitle[useCase]} in this codebase.

${details}

${securityRules}

## Execution Plan
1. **Analyze:** Inspect project framework, server entry points, env conventions, and test setup.
2. **Design:** Plan minimal, modular server-only files (\`relay-client\`, \`relay-errors\`, \`webhook-verify\`, route handlers) and placeholder \`.env.example\` entries.
3. **Implement:**
   - Add typed request/response interfaces matching every payload schema above.
   - Implement \`RelayApiError\`, \`relayFetch\` (timeouts, \`Idempotency-Key\`, \`Retry-After\`), E.164 phone validation, and client-side media size/type guard (<= 5 MB, no \`video\` on WhatsApp Web).
   - Map every error code in the matrix to clean, user-friendly handling without retrying non-retryable 4xx errors.
   - For webhooks: raw-body HMAC-SHA256 verification using \`crypto.timingSafeEqual\`, 300s replay protection, \`X-CC-Event-Id\` idempotency guard, fast 200 ACK, and safe handling of unknown event types.
4. **Test & Verify:** Write unit tests for webhook signature verification, replay/tamper rejection, E.164 normalization, and error parsing (401/403/409/429/502). Run typecheck, lint, tests, and production build.
5. **Report:** Summarize created/modified files and list exact env vars + webhook URL to configure.`;

    case "claude":
      return `${relayIntro}

## Your Task
Implement a production-grade ${scopeTitle[useCase]} in this repository. Follow existing architecture and keep credential handling strictly server-side.

${details}

${securityRules}

## Acceptance Criteria
- Clean server-only module(s) with typed payloads, \`RelayApiError\`, \`relayFetch\`, timeout handling, and \`Idempotency-Key\` forwarding.
- Full handling for every HTTP status and error code in the matrix above (never retry non-retryable 4xx; respect \`Retry-After\` on 429; never bypass 409 \`human_takeover_active\`; block \`video\` uploads before calling the API).
- For webhooks: raw-body read before JSON parsing, timing-safe HMAC-SHA256 check on \`\${timestamp}.\${rawBody}\`, 300s freshness window, \`X-CC-Event-Id\` deduplication, and <10s HTTP 200 response.
- Placeholder entries in \`.env.example\`.
- Focused unit tests (HMAC valid/tampered/expired, error envelope parsing, phone normalization) passing alongside typecheck, lint, and build.`;

    case "v0":
      return `${relayIntro}

## Your Task
Add a complete, working ${scopeTitle[useCase]} to this project (server routes + error handling + clean test UI).

${details}

${securityRules}

## What to Build
1. Server-only Relay client (\`RelayApiError\` + \`relayFetch\`) using \`process.env.RELAY_API_KEY\` and \`process.env.RELAY_API_BASE_URL\` with timeouts and \`Idempotency-Key\` support.
2. Backend route handler(s) with strict schema validation, E.164 phone normalization, and clear JSON errors mapped from the Error Handling Matrix (400/401/403/404/409/413/429/502/503).
3. If webhooks are included, \`POST /api/webhooks/relay\` verifying raw-body HMAC-SHA256 (\`X-CC-Signature\` + \`X-CC-Timestamp\` via \`crypto.timingSafeEqual\`), deduplicating \`X-CC-Event-Id\`, and returning HTTP 200 promptly.
4. A clean, responsive UI styled to match this project to test the integration and display returned \`message_id\`, status, provider, and readable error messages (including \`code\` and \`request_id\`).
5. Empty placeholders in \`.env.example\` and a short setup checklist.`;
  }
}

export function AiPromptsTab() {
  const [tool, setTool] = useState<AgentToolId>("cursor");
  const [useCase, setUseCase] = useState<UseCaseId>("full");
  const [baseUrl, setBaseUrl] = useState("https://your-relay-domain.com");
  const [phoneNumberId, setPhoneNumberId] = useState("YOUR_PHONE_NUMBER_ID");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const toolListRef = useRef<HTMLDivElement | null>(null);
  const toolTabRefs = useRef<Partial<Record<AgentToolId, HTMLButtonElement | null>>>({});
  const useCaseListRef = useRef<HTMLDivElement | null>(null);
  const useCaseTabRefs = useRef<Partial<Record<UseCaseId, HTMLButtonElement | null>>>({});

  const centerTab = (container: HTMLDivElement | null, tab: HTMLButtonElement | null) => {
    if (!container || !tab) return;
    const containerRect = container.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const targetLeft =
      container.scrollLeft +
      (tabRect.left - containerRect.left) -
      container.clientWidth / 2 +
      tabRect.width / 2;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    container.scrollTo({
      left: Math.min(maxScroll, Math.max(0, targetLeft)),
      behavior: "smooth",
    });
  };

  useEffect(() => {
    centerTab(toolListRef.current, toolTabRefs.current[tool] ?? null);
  }, [tool]);

  useEffect(() => {
    centerTab(useCaseListRef.current, useCaseTabRefs.current[useCase] ?? null);
  }, [useCase]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setBaseUrl(window.location.origin);
    }
  }, []);

  const numbersQuery = useQuery({
    queryKey: ["dev-numbers"],
    queryFn: fetchConnectedNumbersDirect,
  });

  const numbers = useMemo(() => numbersQuery.data ?? [], [numbersQuery.data]);
  useEffect(() => {
    if (phoneNumberId === "YOUR_PHONE_NUMBER_ID" && numbers.length > 0 && numbers[0]?.id) {
      setPhoneNumberId(numbers[0].id);
    }
  }, [numbers, phoneNumberId]);

  const activeTool = AGENT_TOOLS.find((t) => t.id === tool) ?? AGENT_TOOLS[0]!;
  const promptText = useMemo(
    () => buildAgentPrompt(tool, useCase, baseUrl, phoneNumberId),
    [tool, useCase, baseUrl, phoneNumberId],
  );

  const envSnippet = useMemo(
    () =>
      [
        `RELAY_API_BASE_URL=${baseUrl.replace(/\/+$/, "")}/api/v1`,
        `RELAY_API_KEY=cc_live_your_api_key_here`,
        `RELAY_PHONE_NUMBER_ID=${phoneNumberId}`,
        `RELAY_WEBHOOK_SECRET=whsec_your_webhook_secret_here`,
      ].join("\n"),
    [baseUrl, phoneNumberId],
  );

  const copy = async (id: string, label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(id);
    toast.success(`${label} copied.`);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
          AI Agent Prompts
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">
          Detailed, copy-ready specs with exact request/response payloads, every error code, retry
          and rate-limit rules, typed fetch wrapper, and HMAC-SHA256 webhook verification. Real keys
          are never embedded.
        </p>
      </div>

      {/* Live pre-fill controls */}
      <div className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-2 sm:p-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="prompt-base-url"
            className="text-[11px] font-medium text-muted-foreground"
          >
            Your Relay API origin
          </Label>
          <Input
            id="prompt-base-url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://your-relay-domain.com"
            className="h-8 rounded-md font-mono text-xs"
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="prompt-number-id"
            className="text-[11px] font-medium text-muted-foreground"
          >
            Connected number (<code className="font-mono">phone_number_id</code>)
          </Label>
          {numbers.length > 0 ? (
            <select
              id="prompt-number-id"
              value={phoneNumberId}
              onChange={(e) => setPhoneNumberId(e.target.value)}
              className="h-8 w-full rounded-md border border-border bg-background px-2.5 font-mono text-xs"
            >
              {numbers.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.phoneNumber ?? n.connectionName} — {n.id.slice(0, 12)}…
                </option>
              ))}
              <option value="YOUR_PHONE_NUMBER_ID">Use placeholder (YOUR_PHONE_NUMBER_ID)</option>
            </select>
          ) : (
            <Input
              id="prompt-number-id"
              value={phoneNumberId}
              onChange={(e) => setPhoneNumberId(e.target.value)}
              placeholder="YOUR_PHONE_NUMBER_ID"
              className="h-8 rounded-md font-mono text-xs"
            />
          )}
        </div>
      </div>

      {/* Tool Tabs */}
      <div className="space-y-2.5 sm:space-y-3">
        <div
          ref={toolListRef}
          role="tablist"
          aria-label="AI coding tools"
          className="flex w-full min-w-0 gap-1 overflow-x-auto border-b border-border pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap"
        >
          {AGENT_TOOLS.map((t) => {
            const active = t.id === tool;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  toolTabRefs.current[t.id] = el;
                }}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={(e) => {
                  setTool(t.id);
                  centerTab(toolListRef.current, e.currentTarget);
                }}
                className={cn(
                  "shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Use-case selector */}
        <div
          ref={useCaseListRef}
          className="flex w-full min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap"
        >
          {USE_CASES.map((u) => {
            const active = u.id === useCase;
            return (
              <button
                key={u.id}
                ref={(el) => {
                  useCaseTabRefs.current[u.id] = el;
                }}
                type="button"
                onClick={(e) => {
                  setUseCase(u.id);
                  centerTab(useCaseListRef.current, e.currentTarget);
                }}
                className={cn(
                  "shrink-0 cursor-pointer whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "border-foreground bg-secondary text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {u.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Prompt Card */}
      <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-col gap-2.5 border-b border-border bg-secondary/30 px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3 sm:px-4 sm:py-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">
              {activeTool.label} — {USE_CASES.find((u) => u.id === useCase)?.label}
            </h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {activeTool.whereToPaste} {activeTool.styleNote}
            </p>
          </div>
          <Button
            size="sm"
            className="h-8 w-fit shrink-0 rounded-md px-3 text-xs"
            onClick={() => void copy("prompt", `${activeTool.label} prompt`, promptText)}
          >
            {copiedKey === "prompt" ? (
              <>
                <Check className="size-3.5" /> Copied
              </>
            ) : (
              <>
                <Copy className="size-3.5" /> Copy prompt
              </>
            )}
          </Button>
        </div>
        <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-[10.5px] leading-relaxed text-foreground sm:max-h-[560px] sm:p-4 sm:text-[11.5px]">
          {promptText}
        </pre>
      </div>

      {/* Environment Variables Helper */}
      <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-foreground">
              Environment variables for your target project
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Paste your actual key and webhook secret only into your target app's server-side
              secrets panel.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 shrink-0 rounded-md px-2.5 text-[11px]"
            onClick={() => void copy("env", ".env template", envSnippet)}
          >
            {copiedKey === "env" ? (
              <>
                <Check className="size-3" /> Copied
              </>
            ) : (
              <>
                <Copy className="size-3" /> Copy .env
              </>
            )}
          </Button>
        </div>
        <pre className="overflow-x-auto bg-secondary/30 px-3 py-2.5 font-mono text-[10.5px] text-foreground sm:px-4 sm:py-3 sm:text-[11px]">
          {envSnippet}
        </pre>
      </div>
    </div>
  );
}
