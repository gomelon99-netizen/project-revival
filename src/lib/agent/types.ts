/** How the AI is allowed to act across the account. One engine, three policies. */
export const AGENT_MODES = ["autonomous", "hybrid", "copilot"] as const;
export type AgentMode = (typeof AGENT_MODES)[number];

export interface ModeInfo {
  key: AgentMode;
  label: string;
  tagline: string;
  description: string;
  points: string[];
}

export const MODES: ModeInfo[] = [
  {
    key: "autonomous",
    label: "Autonomous",
    tagline: "Fully automated",
    description:
      "The AI handles customer conversations on its own, answers questions and escalates when it should.",
    points: [
      "Replies are sent straight away",
      "Handles routine enquiries",
      "Escalates when necessary",
      "Follows your business rules",
    ],
  },
  {
    key: "hybrid",
    label: "Hybrid",
    tagline: "Working together",
    description:
      "The AI answers the easy things; you step in for the sensitive or complicated ones.",
    points: [
      "Automatic replies to routine messages",
      "Hand-off to you when needed",
      "AI help while you reply",
      "Assigns a person when it escalates",
    ],
  },
  {
    key: "copilot",
    label: "Copilot",
    tagline: "You stay in control",
    description: "The AI watches the conversation and helps, but never sends a message by itself.",
    points: [
      "Suggests replies",
      "Summarises conversations",
      "Spots mood and urgency",
      "You approve every message",
    ],
  },
];

/** What is happening with one conversation. `default` follows the account mode; anything else wins. */
export const HANDLINGS = [
  "default",
  "ai",
  "ai_assisted",
  "human",
  "waiting_human",
  "follow_up_pending",
  "resolved",
] as const;
export type Handling = (typeof HANDLINGS)[number];

export interface HandlingInfo {
  key: Handling;
  label: string;
  short: string;
  description: string;
}

export const HANDLING_INFO: Record<Handling, HandlingInfo> = {
  default: {
    key: "default",
    label: "Follow my mode",
    short: "Auto",
    description: "This chat follows whatever your AI agent is set to.",
  },
  ai: {
    key: "ai",
    label: "AI handling",
    short: "AI",
    description: "The AI answers this chat on its own.",
  },
  ai_assisted: {
    key: "ai_assisted",
    label: "AI assisted",
    short: "Assisted",
    description: "The AI suggests replies; you decide what to send.",
  },
  human: {
    key: "human",
    label: "Human handling",
    short: "You",
    description: "The AI stays out of this chat. Only you reply.",
  },
  waiting_human: {
    key: "waiting_human",
    label: "Waiting for human",
    short: "Waiting",
    description: "The AI has stepped back and a person needs to pick this up.",
  },
  follow_up_pending: {
    key: "follow_up_pending",
    label: "AI follow-up pending",
    short: "Follow-up",
    description: "The AI promised to check something and will follow up unless you take over.",
  },
  resolved: {
    key: "resolved",
    label: "Resolved",
    short: "Resolved",
    description: "Done. A new message from the contact reopens it.",
  },
};

/** What the AI may do, as set per action on the Permissions section. */
export const PERMISSION_LEVELS = [
  "allowed",
  "verified_only",
  "verification",
  "human_approval",
  "blocked",
] as const;
export type PermissionLevel = (typeof PERMISSION_LEVELS)[number];

export const PERMISSION_INFO: Record<
  PermissionLevel,
  { label: string; short: string; description: string }
> = {
  allowed: { label: "Allowed", short: "Allowed", description: "The AI can do this on its own." },
  verified_only: {
    label: "Verified info only",
    short: "Verified only",
    description:
      "The AI may do this using only facts from your business information, never guesses.",
  },
  verification: {
    label: "Requires verification",
    short: "Verify first",
    description: "The AI can start it, but a person checks the details before it is confirmed.",
  },
  human_approval: {
    label: "Human approval",
    short: "Approval",
    description: "The AI drafts the reply, but you approve it before it is sent.",
  },
  blocked: {
    label: "Not allowed",
    short: "Blocked",
    description: "The AI must not do this and hands the chat to a person instead.",
  },
};

export const ACTION_KEYS = [
  "answer_questions",
  "check_stock",
  "generate_quotes",
  "create_orders",
  "confirm_payments",
  "issue_refunds",
  "delivery_promises",
] as const;
export type ActionKey = (typeof ACTION_KEYS)[number];

export interface ActionInfo {
  key: ActionKey;
  label: string;
  description: string;
}

export const ACTIONS: ActionInfo[] = [
  {
    key: "answer_questions",
    label: "Answer product questions",
    description: "Explain products, services, opening hours and policies.",
  },
  {
    key: "check_stock",
    label: "Check stock",
    description: "Tell customers whether something is available.",
  },
  {
    key: "generate_quotes",
    label: "Generate quotations",
    description: "Give prices and quotes from your price list.",
  },
  {
    key: "create_orders",
    label: "Create orders",
    description: "Take an order or booking from the customer.",
  },
  {
    key: "confirm_payments",
    label: "Confirm payments",
    description: "Confirm that a payment has been received.",
  },
  { key: "issue_refunds", label: "Issue refunds", description: "Agree or promise refunds." },
  {
    key: "delivery_promises",
    label: "Make delivery promises",
    description: "Give delivery dates and arrival times.",
  },
];

/** How the AI should sound. */
export const TONES = [
  "friendly",
  "warm",
  "professional",
  "concise",
  "playful",
  "empathetic",
] as const;
export type Tone = (typeof TONES)[number];

export const TONE_INFO: Record<Tone, { label: string; guidance: string }> = {
  friendly: {
    label: "Friendly",
    guidance: "Friendly and easy-going, like a helpful colleague. Plain words, contractions.",
  },
  warm: {
    label: "Warm",
    guidance: "Warm and personal. A little kindness, no small talk that gets in the way.",
  },
  professional: {
    label: "Professional",
    guidance: "Professional and clear. Polite, tidy sentences, no slang.",
  },
  concise: {
    label: "Short and direct",
    guidance: "Short and direct. One or two sentences unless asked for detail. No filler.",
  },
  playful: {
    label: "Playful",
    guidance:
      "Playful and light, with a little personality, while staying respectful and never silly about problems.",
  },
  empathetic: {
    label: "Caring",
    guidance: "Caring and patient. Acknowledge how the customer feels before answering.",
  },
};

export type Sentiment = "positive" | "neutral" | "negative";
export const SENTIMENTS: readonly Sentiment[] = ["positive", "neutral", "negative"];

export interface TeamMember {
  id: string;
  name: string;
  contact: string;
}

export interface BusinessContact {
  phone: string;
  email: string;
}

export interface BusinessLocation {
  country: string;
  city: string;
  town: string;
  building: string;
  street: string;
  landmark: string;
}

export interface BusinessOpeningHour {
  day: number;
  enabled: boolean;
  open: string;
  close: string;
}

export interface BusinessProductVariant {
  name: string;
  price: string;
  stock: string;
  sku?: string | undefined;
}

export interface BusinessProduct {
  id?: string | undefined;
  name: string;
  description: string;
  stock: string;
  price: string;
  compareAtPrice?: string | undefined;
  costPrice?: string | undefined;
  imageUrl?: string | undefined;
  sku?: string | undefined;
  category?: string | undefined;
  status?: "active" | "draft" | "archived" | undefined;
  lowStockThreshold?: number | undefined;
  variants: BusinessProductVariant[];
}

export interface BusinessService {
  id?: string | undefined;
  name: string;
  description: string;
  price: string;
  duration?: string | undefined;
  category?: string | undefined;
  imageUrl?: string | undefined;
  status?: "active" | "paused" | undefined;
}

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "fulfilled",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "pending_verification", "paid", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface OrderItem {
  itemId?: string | undefined;
  itemType: "product" | "service";
  name: string;
  variant?: string | undefined;
  quantity: number;
  unitPrice: string;
}

export interface CommerceOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerId?: string | undefined;
  conversationId?: string | undefined;
  whatsappJid?: string | undefined;
  items: OrderItem[];
  total: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  source: "manual" | "ai_agent";
  stockDeducted?: boolean | undefined;
  deliveryAddress?: string | undefined;
  notes?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface CommerceCustomer {
  id: string;
  name: string;
  phone: string;
  email?: string | undefined;
  whatsappJid?: string | undefined;
  conversationId?: string | undefined;
  address?: string | undefined;
  tags?: string[] | undefined;
  notes?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessFaqEntry {
  question: string;
  answer: string;
}

export const ONLINE_PAYMENT_PROVIDERS = [
  "paypal",
  "stripe",
  "pesapal",
  "paystack",
  "flutterwave",
  "bachs",
] as const;
export type OnlinePaymentProviderId = (typeof ONLINE_PAYMENT_PROVIDERS)[number];

export interface OnlinePaymentProviderConfig {
  enabled: boolean;
  paymentLink: string;
  note?: string | undefined;
}

export type MobileMoneyType = "paybill" | "till" | "send_money" | "phone";

export interface MobileMoneyAccount {
  id: string;
  provider: string;
  type: MobileMoneyType;
  businessNumber: string;
  accountNumber?: string | undefined;
  accountName?: string | undefined;
  note?: string | undefined;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchOrSwift?: string | undefined;
  note?: string | undefined;
}

export interface BusinessPaymentMethods {
  online: Record<OnlinePaymentProviderId, OnlinePaymentProviderConfig>;
  mobileMoney: {
    enabled: boolean;
    accounts: MobileMoneyAccount[];
  };
  cash: {
    enabled: boolean;
    instructions: string;
  };
  bank: {
    enabled: boolean;
    accounts: BankAccount[];
  };
}

export const DEFAULT_PAYMENT_METHODS: BusinessPaymentMethods = {
  online: {
    paypal: { enabled: false, paymentLink: "", note: "" },
    stripe: { enabled: false, paymentLink: "", note: "" },
    pesapal: { enabled: false, paymentLink: "", note: "" },
    paystack: { enabled: false, paymentLink: "", note: "" },
    flutterwave: { enabled: false, paymentLink: "", note: "" },
    bachs: { enabled: false, paymentLink: "", note: "" },
  },
  mobileMoney: {
    enabled: false,
    accounts: [],
  },
  cash: {
    enabled: false,
    instructions: "",
  },
  bank: {
    enabled: false,
    accounts: [],
  },
};

export interface CannedReply {
  id: string;
  shortcut: string;
  title: string;
  body: string;
}

export interface InternalChatNote {
  id: string;
  conversationId: string;
  authorName: string;
  text: string;
  mentions: string[];
  createdAt: string;
}

export type WorkflowTrigger =
  "keyword" | "sentiment_negative" | "intent" | "after_hours" | "unsure";

export type WorkflowAction =
  "send_reply" | "escalate" | "require_approval" | "assign_member" | "insert_note";

export interface WorkflowRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: WorkflowTrigger;
  matchValue: string;
  action: WorkflowAction;
  actionValue: string;
}

export interface AgentSettings {
  mode: AgentMode;
  personality: {
    name: string;
    gender: string;
    role: string;
    persona: string;
    tone: Tone;
    custom: string;
    signature: string;
  };
  greeting: { enabled: boolean; message: string };
  workingHours: { enabled: boolean; days: number[]; start: string; end: string; timezone: string };
  knowledge: {
    businessName: string;
    onboardingCompleted?: boolean | undefined;
    welcomeSeen?: boolean | undefined;
    category: string;
    offeringType: "products" | "services";
    currency?: string | undefined;
    business: string;
    website: string;
    contact: string;
    contacts: BusinessContact[];
    location: string;
    locations: BusinessLocation[];
    hours: string;
    openingHours: BusinessOpeningHour[];
    productsStructured: BusinessProduct[];
    servicesStructured: BusinessService[];
    orders: CommerceOrder[];
    customers: CommerceCustomer[];
    cannedReplies?: CannedReply[] | undefined;
    internalNotes?: InternalChatNote[] | undefined;
    workflowRules?: WorkflowRule[] | undefined;
    products: string;
    services: string;
    pricing: string;
    availability: string;
    delivery: string;
    paymentMethods?: BusinessPaymentMethods | undefined;
    faq: string;
    faqEntries: BusinessFaqEntry[];
    faqParagraphs: string[];
    policies: string;
    policyEntries: string[];
  };
  escalation: {
    keywords: string;
    maxAiReplies: number;
    onNegative: boolean;
    onUnsure: boolean;
    afterHours: "hold" | "wait";
    holdingMessage: string;
  };
  assignment: { strategy: "round_robin" | "first"; members: TeamMember[] };
  assignmentCursor: number;
  followUp: { enabled: boolean; afterHours: number; maxFollowUps: number; instructions: string };
  permissions: Record<ActionKey, PermissionLevel>;
}

export const DEFAULT_SETTINGS: AgentSettings = {
  mode: "hybrid",
  personality: {
    name: "",
    gender: "",
    role: "customer care",
    persona: "Helpful, warm and genuinely interested in getting the customer the right answer.",
    tone: "friendly",
    custom: "",
    signature: "",
  },
  greeting: {
    enabled: true,
    message: "Hi! Thanks for reaching out. How can I help you today?",
  },
  workingHours: {
    enabled: false,
    days: [1, 2, 3, 4, 5, 6],
    start: "09:00",
    end: "18:00",
    timezone: "",
  },
  knowledge: {
    businessName: "",
    onboardingCompleted: false,
    welcomeSeen: false,
    category: "",
    offeringType: "products",
    currency: "USD",
    business: "",
    website: "",
    contact: "",
    contacts: [{ phone: "", email: "" }],
    location: "",
    locations: [{ country: "", city: "", town: "", building: "", street: "", landmark: "" }],
    hours: "",
    openingHours: [
      { day: 1, enabled: true, open: "09:00", close: "18:00" },
      { day: 2, enabled: true, open: "09:00", close: "18:00" },
      { day: 3, enabled: true, open: "09:00", close: "18:00" },
      { day: 4, enabled: true, open: "09:00", close: "18:00" },
      { day: 5, enabled: true, open: "09:00", close: "18:00" },
      { day: 6, enabled: true, open: "09:00", close: "18:00" },
      { day: 0, enabled: false, open: "09:00", close: "18:00" },
    ],
    productsStructured: [{ name: "", description: "", stock: "", price: "", variants: [] }],
    servicesStructured: [{ name: "", description: "", price: "" }],
    orders: [],
    customers: [],
    cannedReplies: [],
    internalNotes: [],
    workflowRules: [],
    products: "",
    services: "",
    pricing: "",
    availability: "",
    delivery: "",
    paymentMethods: DEFAULT_PAYMENT_METHODS,
    faq: "",
    faqEntries: [{ question: "", answer: "" }],
    faqParagraphs: [],
    policies: "",
    policyEntries: [""],
  },
  escalation: {
    keywords: "refund, complaint, cancel, lawyer, manager",
    maxAiReplies: 4,
    onNegative: true,
    onUnsure: true,
    afterHours: "hold",
    holdingMessage: "Thanks for your message! Someone from our team will reply shortly.",
  },
  assignment: { strategy: "round_robin", members: [] },
  assignmentCursor: 0,
  followUp: { enabled: false, afterHours: 24, maxFollowUps: 1, instructions: "" },
  permissions: {
    answer_questions: "allowed",
    check_stock: "allowed",
    generate_quotes: "allowed",
    create_orders: "allowed",
    confirm_payments: "verification",
    issue_refunds: "human_approval",
    delivery_promises: "verified_only",
  },
};

/** The mode a chat actually uses: its own override first, otherwise the account mode. */
export function effectiveMode(mode: AgentMode, handling: Handling): AgentMode {
  if (handling === "ai") return "autonomous";
  if (handling === "ai_assisted") return "copilot";
  return mode;
}
