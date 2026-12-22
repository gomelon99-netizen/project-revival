import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Eye, EyeOff, KeyRound, Loader2, RefreshCw, Send } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { OtpPurpose } from "@/lib/developer/otp.server";
import {
  ensureDefaultApiKey,
  getCopyableApiKey,
  getSandboxConsole,
  listDashboardOtps,
  regenerateApiKey,
  sendDashboardOtp,
} from "@/lib/developer/portal.functions";
import { fetchConnectedNumbersDirect } from "@/lib/developer/queries";
import type { DeveloperSection } from "@/lib/developer/types";
import { cn } from "@/lib/utils";

type OtpSubTab = "test" | "apis" | "prompt";
type Lang = "curl" | "node" | "python" | "php";
type PromptTool = "cursor" | "lovable" | "bolt" | "antigravity" | "claude" | "v0";

const PURPOSE_LABELS: Record<OtpPurpose, string> = {
  auth: "General Auth",
  login: "Sign-in Code",
  signup: "Account Signup",
  reset_password: "Password Reset",
  transaction: "Transaction Confirm",
  custom: "Custom Template",
};

const PROMPT_TOOLS: { id: PromptTool; label: string; hint: string }[] = [
  { id: "cursor", label: "Cursor", hint: "Paste into Cursor Agent / Composer (Cmd/Ctrl+I)." },
  {
    id: "lovable",
    label: "Lovable",
    hint: "Paste into Lovable chat. Store keys in Lovable Secrets (server-side only).",
  },
  { id: "bolt", label: "Bolt", hint: "Paste into Bolt.new to wire server routes + OTP delivery." },
  {
    id: "antigravity",
    label: "Antigravity",
    hint: "Paste into Antigravity Agent for your backend OTP generation, verify, and Relay delivery.",
  },
  {
    id: "claude",
    label: "Claude Code",
    hint: "Paste into Claude Code CLI in your target project.",
  },
  { id: "v0", label: "v0 / Replit", hint: "Paste into v0.dev or Replit Agent." },
];

const SELECT_CLASS =
  "flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring";

function buildPreviewMessage(input: {
  code: string;
  purpose: OtpPurpose;
  appName: string;
  expiryMinutes: number;
  messageTemplate: string;
}): string {
  const sampleCode = input.code.trim() || "482910";
  const app = input.appName.trim() || "My App";
  if (input.purpose === "custom" && input.messageTemplate.trim()) {
    return input.messageTemplate
      .replaceAll("{{code}}", sampleCode)
      .replaceAll("{{app_name}}", app)
      .replaceAll("{{expiry_minutes}}", String(input.expiryMinutes));
  }
  const actionLabel: Record<OtpPurpose, string> = {
    auth: "verification code",
    login: "sign-in code",
    signup: "account signup code",
    reset_password: "password reset code",
    transaction: "confirmation code",
    custom: "verification code",
  };
  return `Your ${app} ${actionLabel[input.purpose]} is: ${sampleCode}\n\nExpires in ${input.expiryMinutes} minute${input.expiryMinutes === 1 ? "" : "s"}. Never share this code with anyone.`;
}

function buildOtpAiPrompt(input: {
  tool: PromptTool;
  apiBase: string;
  phoneNumberId: string;
  appName: string;
  purpose: OtpPurpose;
  expiryMinutes: number;
}): string {
  const app = input.appName.trim() || "My App";
  const toolNotes: Record<PromptTool, string> = {
    cursor:
      "Detect this project's framework, build server-side OTP generation/storage/verification in this app, and send the OTP via Relay.",
    lovable:
      "Store and verify OTP hashes inside this project's Supabase/Edge Function backend, keep RELAY_API_KEY in Lovable Secrets, and call Relay only to send the WhatsApp message.",
    bolt: "Build server-side routes that generate & verify OTPs in this app's database/session and call Relay strictly as the WhatsApp delivery provider.",
    antigravity:
      "Implement complete OTP lifecycle (CSPRNG generation, HMAC/SHA-256 hash storage, expiry, attempt limits, verification) on our backend and use Relay solely for WhatsApp delivery.",
    claude:
      "Keep all OTP state, hashing, rate limiting, and verification inside this app's server; use Relay strictly for outbound WhatsApp delivery.",
    v0: "Create backend auth routes that generate/verify OTPs locally and use Relay's /otp/send API to deliver the WhatsApp message.",
  };

  return `## Architecture Overview
Add WhatsApp OTP authentication (${input.purpose}) to **this application**.
- **Our application's backend** generates the OTP code (e.g. 6 CSPRNG digits), hashes and stores it with expiry + attempt limits, and **verifies** the user-submitted code on our server.
- **Relay** is used **solely as the WhatsApp message delivery API** to send the OTP code we generated to the user's WhatsApp number.

${toolNotes[input.tool]}

## Server-Only Environment Variables
Never put \`RELAY_API_KEY\` in browser code or \`VITE_*\` / \`NEXT_PUBLIC_*\` env vars.
\`\`\`env
RELAY_API_BASE_URL=${input.apiBase}
RELAY_API_KEY=cc_live_your_api_key_here
RELAY_PHONE_NUMBER_ID=${input.phoneNumberId}
\`\`\`

## End-to-End Implementation Flow
### Step 1 — Request OTP (Your Backend)
1. Validate the user's phone number and normalize to E.164 (e.g. \`+254712345678\`).
2. Enforce a cooldown (e.g. 30–60s resend timer, max 5 requests per 10 min per number).
3. Generate a 6-digit OTP with \`crypto.randomInt(0, 1_000_000).toString().padStart(6, "0")\`.
4. Store a cryptographic hash (HMAC-SHA256 / SHA-256 + salt) of the code, \`expires_at\` (+${input.expiryMinutes} min), \`attempts = 0\`, and target phone/user in **your** database/session. Never store or log the plaintext OTP.
5. Call Relay **only to deliver the WhatsApp message**:

- **Endpoint:** \`POST ${input.apiBase}/otp/send\`
- **Headers:**
  - \`Authorization: Bearer \${process.env.RELAY_API_KEY}\`
  - \`Content-Type: application/json\`
- **Request body:**
\`\`\`json
{
  "phone_number_id": "${input.phoneNumberId}",
  "to": "+254712345678",
  "code": "482910",
  "purpose": "${input.purpose}",
  "app_name": "${app}",
  "expiry_minutes": ${input.expiryMinutes}
}
\`\`\`
- **Success response (HTTP 200):**
\`\`\`json
{
  "success": true,
  "message_id": "3EB0...",
  "to": "+254712345678",
  "purpose": "${input.purpose}",
  "app_name": "${app}",
  "sender_kind": "${input.phoneNumberId === "sandbox" ? "sandbox" : "connected"}"
}
\`\`\`

### Step 2 — Verify OTP (Your Backend Only)
1. User submits the 6-digit code in your UI (\`autoComplete="one-time-code"\`, \`inputMode="numeric"\`).
2. Your server loads the pending OTP record from **your** database, checks expiry and max attempts (e.g. lock after 5 failed tries), hashes the submitted code, and compares with \`crypto.timingSafeEqual\`.
3. On match, mark the OTP record as consumed/deleted immediately and complete sign-in / signup / password reset. (No call to Relay is needed during verification.)

## Relay Delivery Errors to Handle
- \`400 invalid_recipient\`: Prompt user for a valid phone number with country code.
- \`401 missing_api_key\` / \`invalid_api_key\`: Check \`RELAY_API_KEY\` server secret.
- \`403 insufficient_scope\`: Key needs \`otp.send\` (or \`messages.send\`) and \`sandbox.send\` if using \`"sandbox"\`.
- \`409 connection_unavailable\`: Sender WhatsApp line is disconnected — prompt user or retry later.
- \`429 otp_rate_limited\` / \`rate_limit_exceeded\`: Respect \`Retry-After\` header and show cooldown timer.`;
}

export function OtpTab({ onNavigate }: { onNavigate?: (section: DeveloperSection) => void }) {
  const queryClient = useQueryClient();

  const [subTab, setSubTab] = useState<OtpSubTab>("test");

  // Test form state (delivery testing only)
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [phoneNumberId, setPhoneNumberId] = useState<string>("sandbox");
  const [to, setTo] = useState("");
  const [testCode, setTestCode] = useState("482910");
  const [purpose, setPurpose] = useState<OtpPurpose>("login");
  const [appName, setAppName] = useState("Acme App");
  const [expiryMinutes, setExpiryMinutes] = useState(10);
  const [customTemplate, setCustomTemplate] = useState("");
  const [sending, setSending] = useState(false);

  // API snippets state
  const [apiLang, setApiLang] = useState<Lang>("curl");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // AI prompt state
  const [promptTool, setPromptTool] = useState<PromptTool>("cursor");
  const [revealedDefaultKey, setRevealedDefaultKey] = useState<string | null>(null);
  const [rotatingKey, setRotatingKey] = useState(false);

  const numbersQuery = useQuery({
    queryKey: ["dev-numbers"],
    queryFn: fetchConnectedNumbersDirect,
  });

  const sandboxQuery = useQuery({
    queryKey: ["dev-sandbox"],
    queryFn: () => getSandboxConsole(),
  });

  const defaultKeyQuery = useQuery({
    queryKey: ["dev-default-key"],
    queryFn: () => ensureDefaultApiKey(),
  });

  useEffect(() => {
    const keyId = defaultKeyQuery.data?.keyId;
    const rawKey = defaultKeyQuery.data?.rawKey;
    if (keyId && rawKey) {
      queryClient.setQueryData(["dev-key-secret", keyId], rawKey);
      setRevealedDefaultKey(rawKey);
    } else if (keyId) {
      const cached = queryClient.getQueryData<string>(["dev-key-secret", keyId]);
      if (cached) setRevealedDefaultKey(cached);
    }
    if (defaultKeyQuery.data?.created) {
      void queryClient.invalidateQueries({ queryKey: ["dev-api-keys"] });
    }
  }, [defaultKeyQuery.data, queryClient]);

  const logsQuery = useQuery({
    queryKey: ["dev-otps"],
    queryFn: () => listDashboardOtps(),
  });

  const connectedNumbers = (numbersQuery.data ?? []).filter((n) => n.apiAvailable);
  const sandboxStatus = sandboxQuery.data?.status;
  const recentSends = logsQuery.data?.otps ?? [];

  const origin =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/v1`
      : "https://your-domain.com/api/v1";

  const copyText = async (id: string, label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    toast.success(`${label} copied.`);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const randomizeSampleCode = () => {
    const num = Math.floor(100000 + Math.random() * 900000);
    setTestCode(String(num));
  };

  const handleSendTestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) {
      toast.error("Enter an active Relay API key (copy one from API Keys) to send a test OTP.");
      return;
    }
    if (!to.trim()) {
      toast.error("Enter a test WhatsApp number including country code.");
      return;
    }
    if (testCode.trim().length < 4) {
      toast.error("Enter a test code of at least 4 characters.");
      return;
    }
    if (purpose === "custom" && !customTemplate.includes("{{code}}")) {
      toast.error("Custom template must include {{code}}.");
      return;
    }
    setSending(true);
    try {
      const res = await sendDashboardOtp({
        data: {
          apiKey: apiKeyInput.trim(),
          phoneNumberId,
          to: to.trim(),
          code: testCode.trim(),
          purpose,
          ...(appName.trim() ? { appName: appName.trim() } : {}),
          expiryMinutes,
          ...(purpose === "custom" && customTemplate.trim()
            ? { template: customTemplate.trim() }
            : {}),
        },
      });
      toast.success(`Test OTP delivered to ${res.to} via WhatsApp.`);
      void queryClient.invalidateQueries({ queryKey: ["dev-otps"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-sandbox"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-api-keys"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send test OTP.");
    } finally {
      setSending(false);
    }
  };

  const previewText = buildPreviewMessage({
    code: testCode,
    purpose,
    appName,
    expiryMinutes,
    messageTemplate: customTemplate,
  });

  const payloadObj = useMemo(
    () => ({
      phone_number_id: phoneNumberId,
      to: to.trim() || "+254712345678",
      code: testCode.trim() || "482910",
      purpose,
      app_name: appName.trim() || "Acme App",
      expiry_minutes: expiryMinutes,
    }),
    [phoneNumberId, to, testCode, purpose, appName, expiryMinutes],
  );

  const snippets = useMemo<Record<Lang, string>>(() => {
    const bodyJson = JSON.stringify(payloadObj, null, 2);
    const compactJson = JSON.stringify(payloadObj);
    return {
      curl: `curl -X POST "${origin}/otp/send" \\
  -H "Authorization: Bearer cc_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${compactJson}'`,
      node: `// 1. Generate & store OTP hash on YOUR backend first
const otp = generateSecureOtp();
await saveOtpHash(userPhone, otp);

// 2. Call Relay solely to deliver the OTP via WhatsApp
const res = await fetch("${origin}/otp/send", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.RELAY_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(${bodyJson}),
});`,
      python: `import os, requests

# 1. Generate & store OTP hash on YOUR backend first
# 2. Call Relay solely to deliver the OTP via WhatsApp
res = requests.post(
    "${origin}/otp/send",
    headers={"Authorization": f"Bearer {os.environ['RELAY_API_KEY']}"},
    json=${bodyJson},
    timeout=20,
)`,
      php: `<?php
// Generate & store OTP on your backend, then send via Relay:
$ch = curl_init("${origin}/otp/send");
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    "Authorization: Bearer " . getenv("RELAY_API_KEY"),
    "Content-Type: application/json",
  ],
  CURLOPT_POSTFIELDS => json_encode([
    "phone_number_id" => "${phoneNumberId}",
    "to" => "+254712345678",
    "code" => $generatedOtp,
    "purpose" => "${purpose}",
    "app_name" => "${appName.trim() || "Acme App"}",
    "expiry_minutes" => ${expiryMinutes},
  ]),
]);
curl_exec($ch);`,
    };
  }, [origin, payloadObj, phoneNumberId, purpose, appName, expiryMinutes]);

  const aiPromptText = useMemo(
    () =>
      buildOtpAiPrompt({
        tool: promptTool,
        apiBase: origin,
        phoneNumberId:
          phoneNumberId !== "sandbox" ? phoneNumberId : (connectedNumbers[0]?.id ?? "sandbox"),
        appName,
        purpose,
        expiryMinutes,
      }),
    [promptTool, origin, phoneNumberId, connectedNumbers, appName, purpose, expiryMinutes],
  );

  const envSnippet = useMemo(
    () =>
      [
        `RELAY_API_BASE_URL=${origin}`,
        `RELAY_API_KEY=cc_live_your_api_key_here`,
        `RELAY_PHONE_NUMBER_ID=${
          phoneNumberId !== "sandbox" ? phoneNumberId : (connectedNumbers[0]?.id ?? "sandbox")
        }`,
      ].join("\n"),
    [origin, phoneNumberId, connectedNumbers],
  );

  const activeToolMeta = PROMPT_TOOLS.find((t) => t.id === promptTool) ?? PROMPT_TOOLS[0]!;
  const defaultKeyData = defaultKeyQuery.data;
  const effectiveKeyForPrompt = apiKeyInput.trim() || revealedDefaultKey;
  const activeKeyForPrompt =
    effectiveKeyForPrompt ??
    (defaultKeyData?.keyPrefix ? `${defaultKeyData.keyPrefix}...` : "cc_test_YOUR_API_KEY");

  const quickTestPrompt = useMemo(() => {
    const sampleOtp = testCode.trim() || "482910";
    const sampleApp = appName.trim() || "Acme App";
    const receiverHint = to.trim() ? ` (or use ${to.trim()} if I confirm)` : "";
    return `Test WhatsApp OTP delivery using Relay right now in this workspace:

1. **Ask me for the receiver WhatsApp phone number** (including country code, e.g. \`+254712345678\`)${receiverHint} before executing the test send — and if building a quick test page/endpoint, include a receiver phone number input field.

2. Store \`RELAY_API_KEY\` strictly in server environment variables (\`.env\` / Secrets, never in frontend code):
   - \`RELAY_API_BASE_URL=${origin}\`
   - \`RELAY_API_KEY=${effectiveKeyForPrompt ?? "cc_test_YOUR_API_KEY"}\`
   - \`RELAY_PHONE_NUMBER_ID=${phoneNumberId}\`

3. Create a server-side test helper or route that:
   - Generates a random 6-digit OTP in our backend (e.g. \`"${sampleOtp}"\`) and stores its hash + expiry locally for verification
   - Sends it to the receiver number I gave you via \`POST ${origin}/otp/send\` with headers \`Authorization: Bearer \${RELAY_API_KEY}\` and \`Content-Type: application/json\` and JSON body:
     \`\`\`json
     {
       "phone_number_id": "${phoneNumberId}",
       "to": "<RECEIVER_WHATSAPP_NUMBER>",
       "code": "${sampleOtp}",
       "purpose": "${purpose}",
       "app_name": "${sampleApp}",
       "expiry_minutes": ${expiryMinutes}
     }
     \`\`\`
   - Logs/displays the returned \`message_id\` and \`sender_kind\` (or any \`error.code\` + \`error.message\`) so I can confirm the test OTP message arrives on that WhatsApp number.

Keep OTP generation and verification strictly in my own backend — Relay is only used to send the WhatsApp message.`;
  }, [origin, effectiveKeyForPrompt, phoneNumberId, to, testCode, purpose, appName, expiryMinutes]);

  const handleRevealDefaultKey = async (fillInput = false) => {
    const keyId = defaultKeyData?.keyId;
    if (!keyId) {
      onNavigate?.("keys");
      return;
    }
    const existingSecret =
      revealedDefaultKey ?? queryClient.getQueryData<string>(["dev-key-secret", keyId]) ?? null;
    if (existingSecret) {
      setRevealedDefaultKey(existingSecret);
      if (fillInput) setApiKeyInput(existingSecret);
      return;
    }
    setRotatingKey(true);
    try {
      const recovered = await getCopyableApiKey({ data: { id: keyId } });
      if (recovered.ok) {
        queryClient.setQueryData(["dev-key-secret", keyId], recovered.rawKey);
        setRevealedDefaultKey(recovered.rawKey);
        if (fillInput) setApiKeyInput(recovered.rawKey);
        toast.success(
          fillInput ? "Active API key loaded into Test OTP." : "API key ready to copy.",
        );
        return;
      }
      const res = await regenerateApiKey({ data: { id: keyId } });
      queryClient.setQueryData(["dev-key-secret", keyId], res.rawKey);
      setRevealedDefaultKey(res.rawKey);
      if (fillInput) setApiKeyInput(res.rawKey);
      toast.success("New copyable API key generated.");
      void queryClient.invalidateQueries({ queryKey: ["dev-api-keys"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-default-key"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load API key.");
    } finally {
      setRotatingKey(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            OTP &amp; Verification
          </h2>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            Your system generates and verifies OTP codes; Relay delivers them over WhatsApp. Use
            this tab to test OTP delivery and copy integration code.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-md px-3 text-xs"
            onClick={() => void logsQuery.refetch()}
            disabled={logsQuery.isFetching}
          >
            <RefreshCw className={cn("size-3.5", logsQuery.isFetching && "animate-spin")} /> Refresh
          </Button>
          {onNavigate && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-md px-3 text-xs"
              onClick={() => onNavigate("keys")}
            >
              <KeyRound className="size-3.5" /> API Keys
            </Button>
          )}
        </div>
      </div>

      {/* Sub-navigation (clean text tabs, no splash icon) */}
      <div
        role="tablist"
        aria-label="OTP developer tools"
        className="flex w-full min-w-0 gap-1 overflow-x-auto border-b border-border pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {[
          { id: "test" as OtpSubTab, label: "Test OTP" },
          { id: "apis" as OtpSubTab, label: "APIs" },
          { id: "prompt" as OtpSubTab, label: "AI Prompt" },
        ].map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={cn(
                "shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TEST OTP DELIVERY */}
      {subTab === "test" && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <form
              onSubmit={handleSendTestOtp}
              className="space-y-3.5 rounded-lg border border-border bg-card p-4 text-xs lg:col-span-7"
            >
              <div className="border-b border-border pb-2.5">
                <h3 className="text-sm font-semibold text-foreground">Test OTP delivery</h3>
                <p className="text-[11px] text-muted-foreground">
                  Authenticate with one of your site API keys to simulate calling{" "}
                  <code className="font-mono text-foreground">POST /api/v1/otp/send</code>.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="otp-api-key" className="text-xs">
                    Site API key <span className="text-destructive">*</span>
                  </Label>
                  <div className="flex items-center gap-2">
                    {defaultKeyData?.keyId && (
                      <button
                        type="button"
                        disabled={rotatingKey}
                        onClick={() => void handleRevealDefaultKey(true)}
                        className="cursor-pointer text-[11px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-50"
                      >
                        {rotatingKey ? "Loading..." : "Use starter key"}
                      </button>
                    )}
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate("keys")}
                        className="cursor-pointer text-[11px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                      >
                        Copy from API Keys
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative flex items-center">
                  <Input
                    id="otp-api-key"
                    type={showApiKey ? "text" : "password"}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="cc_test_... or cc_live_..."
                    autoComplete="off"
                    spellCheck={false}
                    className="h-8 pr-9 font-mono text-xs"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showApiKey ? "Hide API key" : "Show API key"}
                    onClick={() => setShowApiKey((prev) => !prev)}
                    className="absolute right-2 cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    {showApiKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="otp-sender" className="text-xs">
                    Send from line
                  </Label>
                  <select
                    id="otp-sender"
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="sandbox">
                      Test Number (&quot;sandbox&quot;) —{" "}
                      {sandboxStatus?.status === "connected"
                        ? sandboxStatus.phoneNumber || "Connected"
                        : sandboxStatus?.status || "Offline"}
                    </option>
                    {connectedNumbers.map((num) => (
                      <option key={num.id} value={num.id}>
                        {num.connectionName} ({num.phoneNumber ?? "Connected"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="otp-to" className="text-xs">
                    Test recipient WhatsApp number
                  </Label>
                  <Input
                    id="otp-to"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    placeholder="+254712345678"
                    className="h-8 text-xs"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="otp-code" className="text-xs">
                      Sample OTP code
                    </Label>
                    <button
                      type="button"
                      onClick={randomizeSampleCode}
                      className="cursor-pointer text-[11px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                    >
                      Randomize
                    </button>
                  </div>
                  <Input
                    id="otp-code"
                    value={testCode}
                    onChange={(e) => setTestCode(e.target.value)}
                    placeholder="482910"
                    maxLength={16}
                    className="h-8 font-mono text-xs tracking-widest"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="otp-app" className="text-xs">
                    App / brand name
                  </Label>
                  <Input
                    id="otp-app"
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="Acme App"
                    maxLength={60}
                    className="h-8 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="otp-purpose" className="text-xs">
                      Purpose
                    </Label>
                    <select
                      id="otp-purpose"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value as OtpPurpose)}
                      className={SELECT_CLASS}
                    >
                      {(Object.keys(PURPOSE_LABELS) as OtpPurpose[]).map((key) => (
                        <option key={key} value={key}>
                          {PURPOSE_LABELS[key]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="otp-expiry" className="text-xs">
                      Expiry text
                    </Label>
                    <select
                      id="otp-expiry"
                      value={expiryMinutes}
                      onChange={(e) => setExpiryMinutes(Number(e.target.value))}
                      className={SELECT_CLASS}
                    >
                      <option value={5}>5 min</option>
                      <option value={10}>10 min</option>
                      <option value={15}>15 min</option>
                      <option value={30}>30 min</option>
                    </select>
                  </div>
                </div>
              </div>

              {purpose === "custom" && (
                <div className="space-y-1.5">
                  <Label htmlFor="otp-template" className="text-xs">
                    Custom wording (must contain <code className="font-mono">{"{{code}}"}</code>)
                  </Label>
                  <Textarea
                    id="otp-template"
                    value={customTemplate}
                    onChange={(e) => setCustomTemplate(e.target.value)}
                    placeholder="Your {{app_name}} code is {{code}}. Valid for {{expiry_minutes}} minutes."
                    rows={2}
                    maxLength={400}
                    className="text-xs"
                  />
                </div>
              )}

              <Button
                type="submit"
                size="sm"
                className="h-8 w-full rounded-md text-xs"
                disabled={sending || !apiKeyInput.trim()}
              >
                {sending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                {apiKeyInput.trim() ? "Send Test OTP" : "Enter API Key to Send Test OTP"}
              </Button>
            </form>

            {/* Preview & How it works */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-lg border border-border bg-card p-4 text-xs">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  WhatsApp message preview
                </p>
                <div className="rounded-md border border-border bg-secondary/40 p-3">
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                    {previewText}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card p-4 text-xs">
                <h3 className="font-semibold text-foreground">How OTP delivery works</h3>
                <ol className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                  <li>
                    <strong className="text-foreground">1. Your backend</strong> generates and
                    stores the OTP hash with expiry and attempt limits.
                  </li>
                  <li>
                    <strong className="text-foreground">2. Relay</strong> delivers that code to the
                    user&apos;s WhatsApp via{" "}
                    <code className="font-mono text-foreground">POST /api/v1/otp/send</code>.
                  </li>
                  <li>
                    <strong className="text-foreground">3. Your backend</strong> verifies the code
                    when your user submits it.
                  </li>
                </ol>
              </div>
            </div>
          </div>

          {/* Ready-made AI test prompt right below manual sending */}
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex flex-col gap-2.5 border-b border-border bg-secondary/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-foreground">
                  Ready-made AI prompt to test OTP sending
                </h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Copy this prompt and paste it into your AI coding agent to test sending OTPs from
                  your own app immediately.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                className="h-8 shrink-0 rounded-md px-3 text-xs"
                onClick={() => void copyText("quick-test-prompt", "Test prompt", quickTestPrompt)}
              >
                {copiedId === "quick-test-prompt" ? (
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

            {defaultKeyData?.schemaReady && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/15 px-4 py-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground">
                    {defaultKeyData.keyName ?? "Default API Key"}:
                  </span>
                  <code className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-foreground">
                    {activeKeyForPrompt}
                  </code>
                  {revealedDefaultKey && (
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Ready to copy for testing.
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {revealedDefaultKey ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 rounded-md px-2.5 text-[11px]"
                      onClick={() =>
                        void copyText("default-api-key", "Default API key", revealedDefaultKey)
                      }
                    >
                      {copiedId === "default-api-key" ? (
                        <>
                          <Check className="size-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" /> Copy key
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 rounded-md px-2.5 text-[11px]"
                      disabled={rotatingKey}
                      onClick={() => void handleRevealDefaultKey(false)}
                    >
                      {rotatingKey && <Loader2 className="size-3 animate-spin" />}
                      Load copyable key
                    </Button>
                  )}
                </div>
              </div>
            )}

            <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[11px] leading-relaxed text-foreground">
              {quickTestPrompt}
            </pre>
          </div>

          {/* Recent OTP deliveries */}
          {recentSends.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <div className="border-b border-border bg-secondary/30 px-4 py-2.5">
                <h3 className="text-xs font-semibold text-foreground">Recent test OTP sends</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead className="border-b border-border bg-secondary/20 text-[11px] font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2">Recipient</th>
                      <th className="px-4 py-2">App / Purpose</th>
                      <th className="px-4 py-2">Sender</th>
                      <th className="px-4 py-2">Sent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {recentSends.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-2 font-mono text-[11.5px] text-foreground">
                          {item.recipient}
                        </td>
                        <td className="px-4 py-2 text-muted-foreground">
                          <span className="font-medium text-foreground">{item.appName}</span> ·{" "}
                          {item.purpose}
                        </td>
                        <td className="px-4 py-2 font-mono text-[11px] text-muted-foreground">
                          {item.senderKind}
                        </td>
                        <td className="px-4 py-2 text-muted-foreground">
                          {new Date(item.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: APIS */}
      {subTab === "apis" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-card p-3 sm:px-4">
            <div className="text-xs">
              <span className="font-medium text-foreground">Delivery endpoint: </span>
              <code className="font-mono text-muted-foreground">POST {origin}/otp/send</code>
            </div>
            <div className="flex items-center rounded-md border border-border bg-background p-0.5 text-xs">
              {(["curl", "node", "python", "php"] as Lang[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setApiLang(l)}
                  className={cn(
                    "cursor-pointer rounded px-2.5 py-1 font-medium capitalize text-muted-foreground",
                    apiLang === l && "bg-foreground text-background",
                  )}
                >
                  {l === "curl" ? "cURL" : l}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/30 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-foreground px-1.5 py-0.5 font-mono text-[10px] font-semibold text-background">
                    POST
                  </span>
                  <code className="font-mono text-xs font-medium text-foreground">/otp/send</code>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">Scope: otp.send</span>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <p className="text-muted-foreground">
                  Generate the OTP on your own server, save its hash + expiry locally, then call
                  Relay with the <code className="font-mono text-foreground">code</code> to send it
                  to the user&apos;s WhatsApp.
                </p>
                <div className="relative rounded-md border border-border bg-zinc-950 p-3 text-zinc-100">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="absolute right-1.5 top-1.5 h-7 rounded-md px-2 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
                    onClick={() => void copyText("api-send", "OTP API snippet", snippets[apiLang])}
                  >
                    {copiedId === "api-send" ? (
                      <Check className="size-3.5" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </Button>
                  <pre className="overflow-x-auto pr-9 font-mono text-[10.5px] leading-relaxed">
                    {snippets[apiLang]}
                  </pre>
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-4 text-xs">
              <h3 className="font-semibold text-foreground">Response &amp; fields</h3>
              <pre className="overflow-x-auto rounded-md border border-border bg-secondary/40 p-2.5 font-mono text-[10.5px]">
                {JSON.stringify(
                  {
                    success: true,
                    message_id: "3EB0123456789ABCDEF",
                    to: "+254712345678",
                    purpose,
                    app_name: appName.trim() || "Acme App",
                    sender_kind: phoneNumberId === "sandbox" ? "sandbox" : "connected",
                  },
                  null,
                  2,
                )}
              </pre>
              <div className="space-y-1.5 text-[11px] text-muted-foreground">
                <p>
                  <code className="font-mono text-foreground">code</code> (required): The code
                  generated by your backend (4–16 chars). Relay formats &amp; delivers it; we never
                  store plaintext codes in request logs.
                </p>
                <p>
                  <code className="font-mono text-foreground">phone_number_id</code>: Your paired
                  WhatsApp number UUID or{" "}
                  <code className="font-mono text-foreground">"sandbox"</code> for the platform Test
                  Number.
                </p>
                <p>
                  <code className="font-mono text-foreground">template</code> (optional): Custom
                  wording containing <code className="font-mono text-foreground">{"{{code}}"}</code>
                  .
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AI PROMPT (NO splash icon) */}
      {subTab === "prompt" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <Label className="text-xs">AI coding agent</Label>
              <div className="flex flex-wrap gap-1">
                {PROMPT_TOOLS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPromptTool(t.id)}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                      promptTool === t.id
                        ? "bg-foreground text-background"
                        : "border border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/30 px-4 py-2.5">
              <div>
                <h3 className="text-xs font-semibold text-foreground">
                  {activeToolMeta.label} OTP integration prompt
                </h3>
                <p className="text-[11px] text-muted-foreground">{activeToolMeta.hint}</p>
              </div>
              <Button
                type="button"
                size="sm"
                className="h-8 rounded-md px-3 text-xs"
                onClick={() => void copyText("otp-ai-prompt", "AI OTP prompt", aiPromptText)}
              >
                {copiedId === "otp-ai-prompt" ? (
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
            <pre className="max-h-[460px] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[11px] leading-relaxed text-foreground">
              {aiPromptText}
            </pre>
          </div>

          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
              <div>
                <h3 className="text-xs font-semibold text-foreground">
                  Server environment variables (.env)
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Keep these strictly on your app&apos;s server.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 rounded-md px-2.5 text-[11px]"
                onClick={() => void copyText("otp-env", ".env template", envSnippet)}
              >
                {copiedId === "otp-env" ? (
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
            <pre className="overflow-x-auto bg-secondary/30 px-4 py-2.5 font-mono text-[11px] text-foreground">
              {envSnippet}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
