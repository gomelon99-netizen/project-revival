export const API_SCOPE_GROUPS = [
  {
    group: "Messaging",
    scopes: [
      { id: "messages.send", label: "Send text messages", description: "POST /v1/messages/send" },
      {
        id: "messages.media.send",
        label: "Send media messages",
        description: "POST /v1/messages/media",
      },
      {
        id: "messages.read",
        label: "Read messages",
        description: "GET /v1/messages & /v1/messages/:id",
      },
    ],
  },
  {
    group: "Verification & OTP",
    scopes: [
      {
        id: "otp.send",
        label: "Send OTP codes",
        description: "POST /v1/otp/send (Auth, login & transaction codes)",
      },
      {
        id: "otp.verify",
        label: "Verify OTP codes",
        description: "POST /v1/otp/verify (Constant-time code validation)",
      },
    ],
  },
  {
    group: "Test Sandbox",
    scopes: [
      {
        id: "sandbox.send",
        label: "Send via Test Number",
        description: "Allow phone_number_id: 'sandbox' for real test sends",
      },
    ],
  },
  {
    group: "Contacts",
    scopes: [
      { id: "contacts.read", label: "Read contacts", description: "GET /v1/contacts" },
      { id: "contacts.write", label: "Create contacts", description: "POST /v1/contacts" },
    ],
  },
  {
    group: "Conversations",
    scopes: [
      {
        id: "conversations.read",
        label: "Read conversations",
        description: "GET /v1/conversations & messages",
      },
      {
        id: "conversations.write",
        label: "Update conversations",
        description: "Reserve for conversation writes",
      },
    ],
  },
  {
    group: "Webhooks",
    scopes: [
      { id: "webhooks.read", label: "Read webhooks", description: "Inspect webhook configuration" },
      {
        id: "webhooks.manage",
        label: "Manage webhooks",
        description: "Create, edit, or delete webhooks",
      },
    ],
  },
  {
    group: "AI Agent",
    scopes: [
      {
        id: "ai.invoke",
        label: "Invoke AI agent",
        description: "POST /v1/ai/respond",
      },
      { id: "ai.read", label: "Read AI outputs", description: "Access AI status & suggestions" },
    ],
  },
  {
    group: "Business",
    scopes: [
      {
        id: "business.read",
        label: "Read connected numbers",
        description: "GET /v1/numbers & /v1/numbers/:id",
      },
    ],
  },
] as const;

export type ApiScope = (typeof API_SCOPE_GROUPS)[number]["scopes"][number]["id"];

export const ALL_SCOPES: ApiScope[] = API_SCOPE_GROUPS.flatMap((g) => g.scopes.map((s) => s.id));

export const WEBHOOK_EVENT_GROUPS = [
  {
    group: "WhatsApp Messaging",
    events: [
      {
        id: "message.received",
        label: "message.received",
        description: "Fired when an incoming WhatsApp message is saved.",
        supported: true,
      },
      {
        id: "message.sent",
        label: "message.sent",
        description: "Fired when a message is accepted for sending.",
        supported: true,
      },
      {
        id: "message.delivered",
        label: "message.delivered",
        description: "Fired when WhatsApp confirms delivery.",
        supported: true,
      },
      {
        id: "message.read",
        label: "message.read",
        description: "Fired when the recipient reads the message.",
        supported: true,
      },
      {
        id: "message.failed",
        label: "message.failed",
        description: "Fired when delivery fails.",
        supported: true,
      },
    ],
  },
  {
    group: "OTP Verification",
    events: [
      {
        id: "otp.sent",
        label: "otp.sent",
        description: "Fired when a verification OTP is generated and sent.",
        supported: true,
      },
      {
        id: "otp.verified",
        label: "otp.verified",
        description: "Fired when a recipient successfully verifies an OTP.",
        supported: true,
      },
    ],
  },
  {
    group: "Conversations",
    events: [
      {
        id: "conversation.created",
        label: "conversation.created",
        description: "Fired when a new conversation thread starts.",
        supported: true,
      },
      {
        id: "conversation.updated",
        label: "conversation.updated",
        description: "Fired when conversation state changes.",
        supported: true,
      },
      {
        id: "conversation.assigned",
        label: "conversation.assigned",
        description: "Fired when a conversation is assigned to a team member.",
        supported: true,
      },
      {
        id: "conversation.resolved",
        label: "conversation.resolved",
        description: "Fired when a conversation is marked resolved.",
        supported: true,
      },
    ],
  },
  {
    group: "AI Agent",
    events: [
      {
        id: "ai.response.generated",
        label: "ai.response.generated",
        description: "Fired when the AI agent writes a reply or suggestion.",
        supported: true,
      },
      {
        id: "ai.human_takeover",
        label: "ai.human_takeover",
        description: "Fired when handling moves to a human agent.",
        supported: true,
      },
      {
        id: "ai.escalation",
        label: "ai.escalation",
        description: "Fired when the AI escalates a chat to the team.",
        supported: true,
      },
    ],
  },
  {
    group: "Connection",
    events: [
      {
        id: "whatsapp.connected",
        label: "whatsapp.connected",
        description: "Fired when a WhatsApp number connects.",
        supported: true,
      },
      {
        id: "whatsapp.disconnected",
        label: "whatsapp.disconnected",
        description: "Fired when a WhatsApp number disconnects or expires.",
        supported: true,
      },
    ],
  },
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENT_GROUPS)[number]["events"][number]["id"];

export const ALL_WEBHOOK_EVENTS: WebhookEventType[] = WEBHOOK_EVENT_GROUPS.flatMap((g) =>
  g.events.map((e) => e.id),
);

export type DeveloperSection =
  | "overview"
  | "keys"
  | "numbers"
  | "otp"
  | "sandbox"
  | "docs"
  | "prompts"
  | "webhooks"
  | "logs"
  | "usage"
  | "settings";

export const SANDBOX_NUMBER_ALIAS = "sandbox";
export const SANDBOX_SESSION_UUID = "00000000-0000-4000-8000-000000000001";

export const PROVIDER_CAPABILITIES = {
  whatsapp_web: {
    id: "whatsapp_web",
    label: "WhatsApp Web",
    supportsText: true,
    supportsImage: true,
    supportsAudio: true,
    supportsDocument: true,
    supportsVideo: false,
    supportsTemplates: false,
    providerRateLimitNote: "20 user sends / min, 10 automated sends / min per connected number.",
  },
} as const;
