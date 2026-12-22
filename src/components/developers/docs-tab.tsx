import { Check, Copy, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Lang = "curl" | "node" | "python" | "php";

interface DocEndpoint {
  id: string;
  category: string;
  method: "GET" | "POST";
  path: string;
  scope: string;
  summary: string;
  body?: string;
  response: string;
  snippets: Record<Lang, string>;
}

export function DocsTab() {
  const [search, setSearch] = useState("");
  const [lang, setLang] = useState<Lang>("curl");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/v1`
      : "https://your-domain.com/api/v1";

  const endpoints = useMemo<DocEndpoint[]>(
    () => [
      {
        id: "send-text",
        category: "Messaging",
        method: "POST",
        path: "/messages/send",
        scope: "messages.send or sandbox.send",
        summary:
          "Send a WhatsApp text message through a connected number or pass phone_number_id: 'sandbox' to use the Test Number. Respects human-takeover locks and supports Idempotency-Key.",
        body: JSON.stringify(
          {
            phone_number_id: "CONNECTION_UUID (or 'sandbox')",
            to: "+254712345678",
            type: "text",
            message: "Hello! Your order has been received.",
          },
          null,
          2,
        ),
        response: JSON.stringify(
          {
            success: true,
            message_id: "3EB0123456789ABCDEF",
            status: "sent",
            provider: "whatsapp_web",
            phone_number_id: "CONNECTION_UUID",
            to: "+254712345678",
          },
          null,
          2,
        ),
        snippets: {
          curl: `curl -X POST "${origin}/messages/send" \\
  -H "Authorization: Bearer cc_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: order-1042" \\
  -d '{"phone_number_id":"CONNECTION_UUID","to":"+254712345678","type":"text","message":"Hello!"}'`,
          node: `const res = await fetch("${origin}/messages/send", {
  method: "POST",
  headers: {
    Authorization: "Bearer cc_live_YOUR_KEY",
    "Content-Type": "application/json",
    "Idempotency-Key": "order-1042",
  },
  body: JSON.stringify({
    phone_number_id: "CONNECTION_UUID",
    to: "+254712345678",
    type: "text",
    message: "Hello! Your order has been received.",
  }),
});
console.log(await res.json());`,
          python: `import requests

res = requests.post(
    "${origin}/messages/send",
    headers={
        "Authorization": "Bearer cc_live_YOUR_KEY",
        "Idempotency-Key": "order-1042",
    },
    json={
        "phone_number_id": "CONNECTION_UUID",
        "to": "+254712345678",
        "type": "text",
        "message": "Hello! Your order has been received.",
    },
)
print(res.json())`,
          php: `<?php
$ch = curl_init("${origin}/messages/send");
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    "Authorization: Bearer cc_live_YOUR_KEY",
    "Content-Type: application/json",
    "Idempotency-Key: order-1042",
  ],
  CURLOPT_POSTFIELDS => json_encode([
    "phone_number_id" => "CONNECTION_UUID",
    "to" => "+254712345678",
    "type" => "text",
    "message" => "Hello! Your order has been received.",
  ]),
]);
echo curl_exec($ch);`,
        },
      },
      {
        id: "send-otp",
        category: "OTP Delivery",
        method: "POST",
        path: "/otp/send",
        scope: "otp.send or messages.send",
        summary:
          "Deliver a backend-generated OTP code over WhatsApp. Your system generates and verifies the OTP; Relay formats and delivers the message.",
        body: JSON.stringify(
          {
            phone_number_id: "sandbox",
            to: "+254712345678",
            code: "482910",
            purpose: "login",
            app_name: "Acme App",
            expiry_minutes: 10,
          },
          null,
          2,
        ),
        response: JSON.stringify(
          {
            success: true,
            message_id: "3EB0123456789ABCDEF",
            to: "+254712345678",
            purpose: "login",
            app_name: "Acme App",
            sender_kind: "sandbox",
          },
          null,
          2,
        ),
        snippets: {
          curl: `curl -X POST "${origin}/otp/send" \\
  -H "Authorization: Bearer cc_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"phone_number_id":"sandbox","to":"+254712345678","code":"482910","purpose":"login","app_name":"Acme App"}'`,
          node: `const res = await fetch("${origin}/otp/send", {
  method: "POST",
  headers: { Authorization: "Bearer cc_live_YOUR_KEY", "Content-Type": "application/json" },
  body: JSON.stringify({
    phone_number_id: "sandbox",
    to: "+254712345678",
    code: generatedOtp,
    purpose: "login",
    app_name: "Acme App",
  }),
});`,
          python: `requests.post(
    "${origin}/otp/send",
    headers={"Authorization": "Bearer cc_live_YOUR_KEY"},
    json={"phone_number_id": "sandbox", "to": "+254712345678", "code": generated_otp, "purpose": "login", "app_name": "Acme App"},
)`,
          php: `// POST ${origin}/otp/send with phone_number_id, to, code, purpose, app_name`,
        },
      },
      {
        id: "send-media",
        category: "Messaging",
        method: "POST",
        path: "/messages/media",
        scope: "messages.media.send",
        summary:
          "Send an image, audio, or document (≤ 5 MB) via HTTPS media_url or base64 data. Video is not currently supported.",
        body: JSON.stringify(
          {
            phone_number_id: "CONNECTION_UUID",
            to: "+254712345678",
            type: "image",
            media_url: "https://example.com/receipt.png",
            caption: "Your payment receipt",
          },
          null,
          2,
        ),
        response: JSON.stringify(
          {
            success: true,
            message_id: "3EB0123456789ABCDEF",
            status: "sent",
            provider: "whatsapp_web",
            media_type: "image",
          },
          null,
          2,
        ),
        snippets: {
          curl: `curl -X POST "${origin}/messages/media" \\
  -H "Authorization: Bearer cc_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"phone_number_id":"CONNECTION_UUID","to":"+254712345678","type":"image","media_url":"https://example.com/receipt.png","caption":"Receipt"}'`,
          node: `const res = await fetch("${origin}/messages/media", {
  method: "POST",
  headers: { Authorization: "Bearer cc_live_YOUR_KEY", "Content-Type": "application/json" },
  body: JSON.stringify({
    phone_number_id: "CONNECTION_UUID",
    to: "+254712345678",
    type: "image",
    media_url: "https://example.com/receipt.png",
    caption: "Receipt",
  }),
});`,
          python: `requests.post(
    "${origin}/messages/media",
    headers={"Authorization": "Bearer cc_live_YOUR_KEY"},
    json={
        "phone_number_id": "CONNECTION_UUID",
        "to": "+254712345678",
        "type": "image",
        "media_url": "https://example.com/receipt.png",
        "caption": "Receipt",
    },
)`,
          php: `// POST ${origin}/messages/media with type: image | audio | document and HTTPS media_url`,
        },
      },
      {
        id: "list-messages",
        category: "Messaging",
        method: "GET",
        path: "/messages?phone_number_id=...&recipient=...&status=...&from=...&to=...&limit=25&offset=0",
        scope: "messages.read",
        summary:
          "Retrieve paginated messages filtered by connected number, recipient, status, message_id, or ISO date range.",
        response: JSON.stringify(
          { success: true, data: [], pagination: { limit: 25, offset: 0, total: 0 } },
          null,
          2,
        ),
        snippets: {
          curl: `curl "${origin}/messages?limit=25" -H "Authorization: Bearer cc_live_YOUR_KEY"`,
          node: `await fetch("${origin}/messages?limit=25", { headers: { Authorization: "Bearer cc_live_YOUR_KEY" } });`,
          python: `requests.get("${origin}/messages", params={"limit": 25}, headers={"Authorization": "Bearer cc_live_YOUR_KEY"})`,
          php: `file_get_contents("${origin}/messages?limit=25"); // pass Authorization header via stream context`,
        },
      },
      {
        id: "list-numbers",
        category: "Business",
        method: "GET",
        path: "/numbers",
        scope: "business.read or messages.read",
        summary:
          "List connected WhatsApp lines accessible to this API key (including the platform sandbox test number) and their capabilities.",
        response: JSON.stringify(
          {
            success: true,
            data: [{ id: "CONNECTION_UUID", provider: "whatsapp_web", status: "connected" }],
          },
          null,
          2,
        ),
        snippets: {
          curl: `curl "${origin}/numbers" -H "Authorization: Bearer cc_live_YOUR_KEY"`,
          node: `await fetch("${origin}/numbers", { headers: { Authorization: "Bearer cc_live_YOUR_KEY" } });`,
          python: `requests.get("${origin}/numbers", headers={"Authorization": "Bearer cc_live_YOUR_KEY"})`,
          php: `// GET ${origin}/numbers`,
        },
      },
      {
        id: "contacts",
        category: "Contacts",
        method: "POST",
        path: "/contacts",
        scope: "contacts.write",
        summary: "Create or update a WhatsApp contact name (also supports GET /contacts).",
        body: JSON.stringify({ phone: "+254712345678", name: "Jane Doe" }, null, 2),
        response: JSON.stringify(
          { success: true, data: { phone: "+254712345678", name: "Jane Doe" } },
          null,
          2,
        ),
        snippets: {
          curl: `curl -X POST "${origin}/contacts" -H "Authorization: Bearer cc_live_YOUR_KEY" -H "Content-Type: application/json" -d '{"phone":"+254712345678","name":"Jane Doe"}'`,
          node: `await fetch("${origin}/contacts", { method: "POST", headers: { Authorization: "Bearer cc_live_YOUR_KEY", "Content-Type": "application/json" }, body: JSON.stringify({ phone: "+254712345678", name: "Jane Doe" }) });`,
          python: `requests.post("${origin}/contacts", headers={"Authorization": "Bearer cc_live_YOUR_KEY"}, json={"phone": "+254712345678", "name": "Jane Doe"})`,
          php: `// POST ${origin}/contacts`,
        },
      },
      {
        id: "conversations",
        category: "Conversations",
        method: "GET",
        path: "/conversations",
        scope: "conversations.read",
        summary:
          "List conversations. Also supports GET /conversations/:id and GET /conversations/:id/messages.",
        response: JSON.stringify(
          { success: true, data: [], pagination: { limit: 25, offset: 0, total: 0 } },
          null,
          2,
        ),
        snippets: {
          curl: `curl "${origin}/conversations" -H "Authorization: Bearer cc_live_YOUR_KEY"`,
          node: `await fetch("${origin}/conversations", { headers: { Authorization: "Bearer cc_live_YOUR_KEY" } });`,
          python: `requests.get("${origin}/conversations", headers={"Authorization": "Bearer cc_live_YOUR_KEY"})`,
          php: `// GET ${origin}/conversations`,
        },
      },
      {
        id: "ai-respond",
        category: "AI Agent",
        method: "POST",
        path: "/ai/respond",
        scope: "ai.invoke",
        summary:
          "Invoke your business's configured AI agent (mode: 'suggest' | 'send' | 'workflow'). Never overrides active human takeover.",
        body: JSON.stringify({ conversation_id: "CONV_UUID", mode: "suggest" }, null, 2),
        response: JSON.stringify(
          {
            success: true,
            data: {
              status: "suggested",
              reply: "Hi! Our delivery takes 24 hours.",
              sentiment: "neutral",
              escalate: false,
            },
          },
          null,
          2,
        ),
        snippets: {
          curl: `curl -X POST "${origin}/ai/respond" -H "Authorization: Bearer cc_live_YOUR_KEY" -H "Content-Type: application/json" -d '{"conversation_id":"CONV_UUID","mode":"suggest"}'`,
          node: `await fetch("${origin}/ai/respond", { method: "POST", headers: { Authorization: "Bearer cc_live_YOUR_KEY", "Content-Type": "application/json" }, body: JSON.stringify({ conversation_id: "CONV_UUID", mode: "suggest" }) });`,
          python: `requests.post("${origin}/ai/respond", headers={"Authorization": "Bearer cc_live_YOUR_KEY"}, json={"conversation_id": "CONV_UUID", "mode": "suggest"})`,
          php: `// POST ${origin}/ai/respond`,
        },
      },
    ],
    [origin],
  );

  const filtered = endpoints.filter((ep) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      ep.path.toLowerCase().includes(q) ||
      ep.category.toLowerCase().includes(q) ||
      ep.summary.toLowerCase().includes(q) ||
      ep.scope.toLowerCase().includes(q)
    );
  });

  const copySnippet = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Code copied.");
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            API Documentation
          </h2>
          <p className="break-all text-[11px] text-muted-foreground sm:text-xs">
            Base URL: <code className="font-mono text-foreground">{origin}</code>
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search endpoints…"
              className="h-8 rounded-md pl-8 text-xs"
            />
          </div>
          <div className="flex w-full items-center overflow-x-auto rounded-md border border-border bg-card p-0.5 text-xs [scrollbar-width:none] sm:w-auto">
            {(["curl", "node", "python", "php"] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={cn(
                  "flex-1 shrink-0 cursor-pointer whitespace-nowrap rounded px-2 py-1 font-medium capitalize text-muted-foreground sm:flex-initial",
                  lang === l && "bg-foreground text-background",
                )}
              >
                {l === "curl" ? "cURL" : l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Auth, Rate Limits, Signature Verification */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4 text-xs">
          <h3 className="font-semibold text-foreground">Authentication & rate limits</h3>
          <p className="mt-1.5 leading-relaxed text-muted-foreground">
            Pass your secret key on every request using{" "}
            <code className="font-mono text-foreground">Authorization: Bearer cc_live_...</code> (or{" "}
            <code className="font-mono text-foreground">x-api-key</code>). Every response includes{" "}
            <code className="font-mono">RateLimit-Limit</code>,{" "}
            <code className="font-mono">RateLimit-Remaining</code>, and{" "}
            <code className="font-mono">RateLimit-Reset</code> headers. Exceeding the limit returns
            HTTP <code className="font-mono">429</code> with{" "}
            <code className="font-mono">Retry-After</code>.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 text-xs">
          <h3 className="font-semibold text-foreground">Webhook signature verification</h3>
          <p className="mt-1.5 leading-relaxed text-muted-foreground">
            Verify every delivery using HMAC-SHA256 over{" "}
            <code className="font-mono text-foreground">{"`${X-CC-Timestamp}.${rawBody}`"}</code>{" "}
            with your signing secret, then compare in constant time against{" "}
            <code className="font-mono text-foreground">X-CC-Signature</code> (
            <code className="font-mono">sha256=...</code>).
          </p>
        </div>
      </div>

      {/* Endpoints */}
      <div className="space-y-4">
        {filtered.map((ep) => (
          <div
            key={ep.id}
            className="min-w-0 overflow-hidden rounded-lg border border-border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/30 px-3 py-2.5 sm:px-4 sm:py-3">
              <div className="flex min-w-0 items-start gap-2 sm:items-center">
                <span
                  className={cn(
                    "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold sm:text-[10.5px]",
                    ep.method === "POST"
                      ? "bg-foreground text-background"
                      : "bg-secondary text-foreground",
                  )}
                >
                  {ep.method}
                </span>
                <code className="min-w-0 break-all font-mono text-[11px] font-medium text-foreground sm:text-xs">
                  {ep.path}
                </code>
              </div>
              <span className="font-mono text-[10.5px] text-muted-foreground sm:text-[11px]">
                Scope: {ep.scope}
              </span>
            </div>
            <div className="space-y-3 p-3 sm:p-4">
              <p className="text-[11px] leading-relaxed text-muted-foreground sm:text-xs">
                {ep.summary}
              </p>
              <div className="relative rounded-md border border-border bg-zinc-950 p-2.5 text-zinc-100 sm:p-3">
                <Button
                  size="sm"
                  variant="ghost"
                  className="absolute right-1.5 top-1.5 h-7 rounded-md px-2 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white sm:right-2 sm:top-2"
                  onClick={() => void copySnippet(ep.id, ep.snippets[lang])}
                >
                  {copiedId === ep.id ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </Button>
                <pre className="overflow-x-auto pr-9 font-mono text-[10.5px] leading-relaxed sm:pr-10 sm:text-[11.5px]">
                  {ep.snippets[lang]}
                </pre>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {ep.body && (
                  <div>
                    <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                      Request body
                    </p>
                    <pre className="overflow-x-auto rounded-md border border-border bg-secondary/40 p-2.5 font-mono text-[11px]">
                      {ep.body}
                    </pre>
                  </div>
                )}
                <div className={!ep.body ? "md:col-span-2" : ""}>
                  <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                    Example response
                  </p>
                  <pre className="overflow-x-auto rounded-md border border-border bg-secondary/40 p-2.5 font-mono text-[11px]">
                    {ep.response}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
