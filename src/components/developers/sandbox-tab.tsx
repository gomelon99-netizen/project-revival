import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Check, Copy, FlaskConical, Loader2, RefreshCw, Send, Shield } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { getSandboxConsole, sendSandboxTest } from "@/lib/developer/portal.functions";
import type { DeveloperSection } from "@/lib/developer/types";
import { cn } from "@/lib/utils";

const PRESETS = [
  {
    id: "welcome",
    label: "Welcome text",
    body: "Hello from Relay! This message was delivered from the platform test number.",
  },
  {
    id: "order",
    label: "Order alert",
    body: "Order #4821 confirmed. Your package is being prepared for dispatch today.",
  },
  {
    id: "reminder",
    label: "Appointment",
    body: "Reminder: Your consultation starts tomorrow at 10:00 AM. Reply if you need to reschedule.",
  },
] as const;

export function SandboxTab({
  onNavigate,
  onSchemaMissing,
}: {
  onNavigate?: (section: DeveloperSection) => void;
  onSchemaMissing?: (missing: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [to, setTo] = useState("");
  const [message, setMessage] = useState<string>(PRESETS[0].body);
  const [sending, setSending] = useState(false);
  const [copiedAlias, setCopiedAlias] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const consoleQuery = useQuery({
    queryKey: ["dev-sandbox"],
    queryFn: async () => {
      const res = await getSandboxConsole();
      onSchemaMissing?.(!res.schemaReady);
      return res;
    },
  });

  const status = consoleQuery.data?.status;
  const messages = consoleQuery.data?.messages ?? [];
  const isConnected = status?.status === "connected";

  const origin =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/v1`
      : "https://your-domain.com/api/v1";

  const curlExample = `curl -X POST "${origin}/messages/send" \\
  -H "Authorization: Bearer cc_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "phone_number_id": "sandbox",
    "to": "${to.trim() || "+254712345678"}",
    "type": "text",
    "message": "Hello from the Relay Test Number!"
  }'`;

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!to.trim() || !message.trim()) {
      toast.error("Enter a recipient phone number and message.");
      return;
    }
    setSending(true);
    try {
      const res = await sendSandboxTest({ data: { to: to.trim(), message: message.trim() } });
      toast.success(`Delivered to ${res.recipient} from ${res.senderPhone ?? "Test Number"}.`);
      void queryClient.invalidateQueries({ queryKey: ["dev-sandbox"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send test message.");
      void queryClient.invalidateQueries({ queryKey: ["dev-sandbox"] });
    } finally {
      setSending(false);
    }
  };

  const copyAlias = async () => {
    await navigator.clipboard.writeText("sandbox");
    setCopiedAlias(true);
    toast.success('Copied "sandbox" identifier.');
    window.setTimeout(() => setCopiedAlias(false), 1400);
  };

  const copyCurl = async () => {
    await navigator.clipboard.writeText(curlExample);
    setCopiedCurl(true);
    toast.success("cURL example copied.");
    window.setTimeout(() => setCopiedCurl(false), 1400);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            Test Number (Sandbox)
          </h2>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            Send real WhatsApp messages and OTPs to your phone using Relay's site-managed test
            number before connecting your business line.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-md px-3 text-xs"
            onClick={() => void consoleQuery.refetch()}
            disabled={consoleQuery.isFetching}
          >
            <RefreshCw className={cn("size-3.5", consoleQuery.isFetching && "animate-spin")} />{" "}
            Refresh
          </Button>
          {onNavigate && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-md px-3 text-xs"
              onClick={() => onNavigate("otp")}
            >
              Open OTP Lab
            </Button>
          )}
          {status?.canManage && (
            <Button size="sm" variant="outline" className="h-8 rounded-md px-3 text-xs" asChild>
              <Link to="/admin">
                <Shield className="size-3.5" /> Admin setup
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Live Sandbox Status Summary (Read-only for regular users) */}
      {consoleQuery.isPending ? (
        <Skeleton className="h-24 w-full rounded-lg" />
      ) : (
        <div className="rounded-lg border border-border bg-card p-4 text-xs">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <FlaskConical className="size-4 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">
                  {status?.phoneNumber ? `Sandbox ${status.phoneNumber}` : "Platform Test Number"}
                </span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                    isConnected
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                  )}
                >
                  {isConnected ? "Online" : "Offline"}
                </span>
              </div>
              <p className="text-[11.5px] text-muted-foreground">
                Pass <code className="font-mono text-foreground">phone_number_id: "sandbox"</code>{" "}
                in Messaging or OTP API calls. Daily allowance:{" "}
                <span className="font-medium tabular-nums text-foreground">
                  {status?.dailyUsed ?? 0} / {status?.dailyLimit ?? 25}
                </span>{" "}
                test messages used in the last 24h.
              </p>
              {!isConnected && (
                <p className="text-[11px] text-muted-foreground">
                  This test number is managed centrally by the site administrator and is currently
                  offline.
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-2 py-1">
                <code className="font-mono text-[11px] text-foreground">sandbox</code>
                <button
                  type="button"
                  onClick={() => void copyAlias()}
                  aria-label="Copy sandbox ID"
                  className="cursor-pointer text-muted-foreground hover:text-foreground"
                >
                  {copiedAlias ? <Check className="size-3" /> : <Copy className="size-3" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Console Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleSendTest}
          className="space-y-3.5 rounded-lg border border-border bg-card p-4 text-xs"
        >
          <div className="border-b border-border pb-2.5">
            <h3 className="text-sm font-semibold text-foreground">Send a real test message</h3>
            <p className="text-[11px] text-muted-foreground">
              Enter your own WhatsApp number (with country code) to receive an actual message.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sandbox-to" className="text-xs">
              Recipient WhatsApp number
            </Label>
            <Input
              id="sandbox-to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="+254712345678"
              className="h-8 text-xs"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="sandbox-msg" className="text-xs">
                Message body
              </Label>
              <div className="flex flex-wrap gap-1">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setMessage(preset.body)}
                    className="cursor-pointer rounded border border-border bg-secondary/50 px-2 py-0.5 text-[10.5px] text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <Textarea
              id="sandbox-msg"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              maxLength={2000}
              className="text-xs"
              required
            />
          </div>

          <Button
            type="submit"
            size="sm"
            className="h-8 w-full rounded-md text-xs"
            disabled={sending || !isConnected}
          >
            {sending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Send className="size-3.5" />
            )}
            {isConnected ? "Send real WhatsApp test" : "Test number currently offline"}
          </Button>
        </form>

        <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
          <div className="border-b border-border pb-2.5">
            <h3 className="text-sm font-semibold text-foreground">Use Test Number from code</h3>
            <p className="text-[11px] text-muted-foreground">
              Replace <code className="font-mono text-foreground">phone_number_id</code> with{" "}
              <code className="font-mono text-foreground">"sandbox"</code> in{" "}
              <code className="font-mono text-foreground">POST /v1/messages/send</code> or{" "}
              <code className="font-mono text-foreground">POST /v1/otp/send</code>.
            </p>
          </div>
          <div className="relative rounded-md border border-border bg-zinc-950 p-2.5 text-zinc-100">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="absolute right-1.5 top-1.5 h-7 rounded-md px-2 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
              onClick={() => void copyCurl()}
            >
              {copiedCurl ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            </Button>
            <pre className="overflow-x-auto pr-9 font-mono text-[10.5px] leading-relaxed">
              {curlExample}
            </pre>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Sandbox sends share the real WhatsApp gateway and webhooks, capped at 5 requests/min and
            25 messages/24h per account so the test line stays reliable for everyone.
          </p>
        </div>
      </div>

      {/* Recent Sandbox Sends */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="border-b border-border bg-secondary/30 px-4 py-2.5">
          <h3 className="text-xs font-semibold text-foreground">Recent test number deliveries</h3>
        </div>
        {messages.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            No sandbox test messages sent from this account yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-border bg-secondary/20 text-[11px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2">Recipient</th>
                  <th className="px-4 py-2">Type</th>
                  <th className="px-4 py-2">Message</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Sent at</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {messages.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5 font-mono text-[11.5px] text-foreground">
                      {item.recipient}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] uppercase text-muted-foreground">
                      {item.kind}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-muted-foreground">
                      {item.messagePreview}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                          item.status === "sent"
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-destructive/10 text-destructive",
                        )}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
