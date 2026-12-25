import { z } from "zod";

import {
  ACTION_KEYS,
  AGENT_MODES,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SETTINGS,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  PERMISSION_LEVELS,
  SENTIMENTS,
  TONES,
  type ActionKey,
  type AgentMode,
  type AgentSettings,
  type PermissionLevel,
  type Sentiment,
  type Tone,
} from "./types";

export const KNOWLEDGE_SECTION_MAX = 20000;
export const PERSONALITY_CUSTOM_MAX = 600;
export const SIGNATURE_MAX = 80;
export const GREETING_MAX = 500;
export const IDENTITY_FIELD_MAX = 120;
export const PERSONA_MAX = 1000;
export const HOLDING_MESSAGE_MAX = 300;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const text = (max: number) => z.string().max(max);

const modeSchema = z.enum(AGENT_MODES);
const personalitySchema = z.object({
  name: text(IDENTITY_FIELD_MAX),
  gender: text(IDENTITY_FIELD_MAX),
  role: text(IDENTITY_FIELD_MAX),
  persona: text(PERSONA_MAX),
  tone: z.enum(TONES),
  custom: text(PERSONALITY_CUSTOM_MAX),
  signature: text(SIGNATURE_MAX),
});
const greetingSchema = z.object({ enabled: z.boolean(), message: text(GREETING_MAX) });
const workingHoursSchema = z.object({
  enabled: z.boolean(),
  days: z.array(z.number().int().min(0).max(6)).max(7),
  start: time,
  end: time,
  timezone: text(64),
});
const businessContactSchema = z.object({ phone: text(120), email: text(160) });
const businessLocationSchema = z.object({
  country: text(100),
  city: text(100),
  town: text(100),
  building: text(160),
  street: text(200),
  landmark: text(200),
});
const openingHourSchema = z.object({
  day: z.number().int().min(0).max(6),
  enabled: z.boolean(),
  open: time,
  close: time,
});
const productVariantSchema = z.object({
  name: text(160),
  price: text(80),
  stock: text(80),
  sku: text(64).optional(),
});
const productSchema = z.object({
  id: text(64).optional(),
  name: text(160),
  description: text(2000),
  stock: text(80),
  price: text(80),
  compareAtPrice: text(80).optional(),
  costPrice: text(80).optional(),
  imageUrl: text(500).optional(),
  sku: text(64).optional(),
  category: text(80).optional(),
  status: z.enum(["active", "draft", "archived"]).optional(),
  lowStockThreshold: z.number().int().min(0).max(10000).optional(),
  variants: z.array(productVariantSchema).max(30),
});
const serviceSchema = z.object({
  id: text(64).optional(),
  name: text(160),
  description: text(2000),
  price: text(80),
  duration: text(80).optional(),
  category: text(80).optional(),
  imageUrl: text(500).optional(),
  status: z.enum(["active", "paused"]).optional(),
});
const orderItemSchema = z.object({
  itemId: text(64).optional(),
  itemType: z.enum(["product", "service"]),
  name: text(160).min(1),
  variant: text(160).optional(),
  quantity: z.number().int().min(1).max(10000),
  unitPrice: text(80),
});
const orderSchema = z.object({
  id: text(64).min(1),
  orderNumber: text(32).min(1),
  customerName: text(160),
  customerPhone: text(64),
  customerId: text(64).optional(),
  conversationId: text(64).optional(),
  whatsappJid: text(120).optional(),
  items: z.array(orderItemSchema).min(1).max(50),
  total: text(80),
  status: z.enum(ORDER_STATUSES),
  paymentStatus: z.enum(PAYMENT_STATUSES),
  source: z.enum(["manual", "ai_agent"]),
  stockDeducted: z.boolean().optional(),
  deliveryAddress: text(300).optional(),
  notes: text(1000).optional(),
  createdAt: text(40),
  updatedAt: text(40),
});
const customerSchema = z.object({
  id: text(64).min(1),
  name: text(160),
  phone: text(64),
  email: text(160).optional(),
  whatsappJid: text(120).optional(),
  conversationId: text(64).optional(),
  address: text(300).optional(),
  tags: z.array(text(40)).max(15).optional(),
  notes: text(1000).optional(),
  createdAt: text(40),
  updatedAt: text(40),
});
const cannedReplySchema = z.object({
  id: text(64).min(1),
  shortcut: text(40).min(1),
  title: text(80).min(1),
  body: text(2000).min(1),
});
const internalNoteSchema = z.object({
  id: text(64).min(1),
  conversationId: text(64).min(1),
  authorName: text(120),
  text: text(2000).min(1),
  mentions: z.array(text(80)).max(20).optional().default([]),
  createdAt: text(40),
});
const workflowRuleSchema = z.object({
  id: text(64).min(1),
  name: text(100).min(1),
  enabled: z.boolean(),
  trigger: z.enum(["keyword", "sentiment_negative", "intent", "after_hours", "unsure"]),
  matchValue: text(200).default(""),
  action: z.enum(["send_reply", "escalate", "require_approval", "assign_member", "insert_note"]),
  actionValue: text(500).default(""),
});
const onlineProviderConfigSchema = z.object({
  enabled: z.boolean(),
  paymentLink: text(500),
  note: text(300).optional(),
});
const mobileMoneyAccountSchema = z.object({
  id: text(64).min(1),
  provider: text(80),
  type: z.enum(["paybill", "till", "send_money", "phone"]),
  businessNumber: text(80),
  accountNumber: text(80).optional(),
  accountName: text(120).optional(),
  note: text(300).optional(),
});
const bankAccountSchema = z.object({
  id: text(64).min(1),
  bankName: text(120),
  accountName: text(160),
  accountNumber: text(80),
  branchOrSwift: text(120).optional(),
  note: text(300).optional(),
});
const paymentMethodsSchema = z.object({
  online: z.object({
    paypal: onlineProviderConfigSchema,
    stripe: onlineProviderConfigSchema,
    pesapal: onlineProviderConfigSchema,
    paystack: onlineProviderConfigSchema,
    flutterwave: onlineProviderConfigSchema,
    bachs: onlineProviderConfigSchema,
  }),
  mobileMoney: z.object({
    enabled: z.boolean(),
    accounts: z.array(mobileMoneyAccountSchema).max(15),
  }),
  cash: z.object({
    enabled: z.boolean(),
    instructions: text(500),
  }),
  bank: z.object({
    enabled: z.boolean(),
    accounts: z.array(bankAccountSchema).max(10),
  }),
});
const faqEntrySchema = z.object({ question: text(500), answer: text(4000) });
const knowledgeSchema = z.object({
  businessName: text(160),
  onboardingCompleted: z.boolean().optional(),
  welcomeSeen: z.boolean().optional(),
  category: text(120),
  offeringType: z.enum(["products", "services"]),
  currency: text(12).optional().default("USD"),
  business: text(KNOWLEDGE_SECTION_MAX),
  website: text(500),
  contact: text(4000),
  contacts: z.array(businessContactSchema).max(20),
  location: text(2000),
  locations: z.array(businessLocationSchema).max(20),
  hours: text(4000),
  openingHours: z.array(openingHourSchema).max(7),
  productsStructured: z.array(productSchema).max(150),
  servicesStructured: z.array(serviceSchema).max(100),
  orders: z.array(orderSchema).max(200).optional().default([]),
  customers: z.array(customerSchema).max(200).optional().default([]),
  cannedReplies: z.array(cannedReplySchema).max(100).optional().default([]),
  internalNotes: z.array(internalNoteSchema).max(500).optional().default([]),
  workflowRules: z.array(workflowRuleSchema).max(50).optional().default([]),
  products: text(KNOWLEDGE_SECTION_MAX),
  services: text(KNOWLEDGE_SECTION_MAX),
  pricing: text(KNOWLEDGE_SECTION_MAX),
  availability: text(KNOWLEDGE_SECTION_MAX),
  delivery: text(KNOWLEDGE_SECTION_MAX),
  paymentMethods: paymentMethodsSchema.optional().default(DEFAULT_PAYMENT_METHODS),
  faq: text(KNOWLEDGE_SECTION_MAX),
  faqEntries: z.array(faqEntrySchema).max(100),
  faqParagraphs: z.array(text(20000)).max(50),
  policies: text(KNOWLEDGE_SECTION_MAX),
  policyEntries: z.array(text(20000)).max(100),
});
const escalationSchema = z.object({
  keywords: text(300),
  maxAiReplies: z.number().int().min(1).max(20),
  onNegative: z.boolean(),
  onUnsure: z.boolean(),
  afterHours: z.enum(["hold", "wait"]),
  holdingMessage: text(HOLDING_MESSAGE_MAX),
});
const assignmentSchema = z.object({
  strategy: z.enum(["round_robin", "first"]),
  members: z
    .array(z.object({ id: text(40).min(1), name: text(60).min(1), contact: text(120) }))
    .max(20),
});
const followUpSchema = z.object({
  enabled: z.boolean(),
  afterHours: z
    .number()
    .min(1)
    .max(24 * 14),
  maxFollowUps: z.number().int().min(1).max(3),
  instructions: text(500),
});
const permissionsSchema = z
  .partialRecord(z.enum(ACTION_KEYS), z.enum(PERMISSION_LEVELS))
  .transform(
    (value) =>
      ({ ...DEFAULT_SETTINGS.permissions, ...value }) as Record<ActionKey, PermissionLevel>,
  );

/** Everything a person can change on the AI agent page, validated before it is saved. */
export const agentSettingsInput = z.object({
  mode: modeSchema,
  personality: personalitySchema,
  greeting: greetingSchema,
  workingHours: workingHoursSchema,
  knowledge: knowledgeSchema,
  escalation: escalationSchema,
  assignment: assignmentSchema,
  followUp: followUpSchema,
  permissions: permissionsSchema,
});
export type AgentSettingsInput = z.infer<typeof agentSettingsInput>;

/** The agent settings table row, as PostgREST returns it. */
export interface AgentSettingsRow {
  mode: string;
  personality: unknown;
  working_hours: unknown;
  knowledge: unknown;
  escalation: unknown;
  assignment: unknown;
  assignment_cursor: number | null;
  greeting?: unknown;
  follow_up: unknown;
  permissions: unknown;
}

/** Merges every saved section over the defaults; a broken section falls back to its default. */
export function parseSettingsRow(row: AgentSettingsRow | null): AgentSettings {
  const d = DEFAULT_SETTINGS;
  if (!row) return structuredClone(d);
  const mode = modeSchema.catch(d.mode).parse(row.mode);
  const cursor =
    typeof row.assignment_cursor === "number" && row.assignment_cursor >= 0
      ? Math.floor(row.assignment_cursor)
      : 0;
  const savedPersonality = personalitySchema.partial().catch({}).parse(row.personality) as Partial<
    AgentSettings["personality"]
  >;
  const savedKnowledge = knowledgeSchema.partial().catch({}).parse(row.knowledge) as Partial<
    AgentSettings["knowledge"]
  >;
  const savedGreeting = greetingSchema.partial().catch({}).parse(row.greeting) as Partial<
    AgentSettings["greeting"]
  >;
  return {
    mode,
    personality: { ...d.personality, ...savedPersonality },
    greeting: { ...d.greeting, ...savedGreeting },
    workingHours: workingHoursSchema.catch(d.workingHours).parse(row.working_hours),
    knowledge: { ...d.knowledge, ...savedKnowledge },
    escalation: escalationSchema.catch(d.escalation).parse(row.escalation),
    assignment: assignmentSchema.catch(d.assignment).parse(row.assignment),
    assignmentCursor: cursor,
    followUp: followUpSchema.catch(d.followUp).parse(row.follow_up),
    permissions: permissionsSchema.catch(d.permissions).parse(row.permissions),
  };
}

/** The column values to save for a validated settings object. */
export function settingsToRow(userId: string, input: AgentSettingsInput) {
  return {
    user_id: userId,
    mode: input.mode,
    personality: input.personality,
    greeting: input.greeting,
    working_hours: input.workingHours,
    knowledge: input.knowledge,
    escalation: input.escalation,
    assignment: input.assignment,
    follow_up: input.followUp,
    permissions: input.permissions,
    updated_at: new Date().toISOString(),
  };
}

export { z as _z };
export type { ActionKey, AgentMode, PermissionLevel, Sentiment, Tone };
