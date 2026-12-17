import { describe, expect, it } from "vitest";

import { formatKnowledge, parseAgentOutput } from "@/lib/agent/prompts";
import { parseSettingsRow } from "@/lib/agent/settings";
import { DEFAULT_SETTINGS } from "@/lib/agent/types";
import {
  createOrderInKnowledge,
  flattenInventoryRows,
  mergeCustomersDirectory,
  parseLegacyProductsText,
  parseLegacyServicesText,
  resolveOfferingMode,
  updateOrderStatusInKnowledge,
} from "@/lib/commerce/catalog";

describe("commerce catalog & AI integration", () => {
  it("formats structured products, variants, and services into AI knowledge", () => {
    const knowledge = {
      ...DEFAULT_SETTINGS.knowledge,
      businessName: "Oak & Linen",
      productsStructured: [
        {
          id: "prod_1",
          name: "Walnut Sofa",
          description: "Solid American walnut frame",
          price: "$890",
          stock: "4",
          sku: "WS-01",
          status: "active" as const,
          variants: [
            { name: "Oatmeal Linen", price: "$890", stock: "3" },
            { name: "Charcoal Wool", price: "$940", stock: "1" },
          ],
        },
        {
          id: "prod_draft",
          name: "Prototype Bench",
          description: "Internal draft",
          price: "$300",
          stock: "2",
          status: "draft" as const,
          variants: [],
        },
      ],
      servicesStructured: [
        {
          id: "svc_1",
          name: "White-glove assembly",
          description: "In-room setup and packaging removal",
          price: "$75",
          duration: "45 mins",
          status: "active" as const,
        },
      ],
    };

    const productPrompt = formatKnowledge({
      ...knowledge,
      offeringType: "products",
    });
    expect(productPrompt).toContain("Walnut Sofa");
    expect(productPrompt).toContain("Price: $890 | Stock: 4");
    expect(productPrompt).toContain("Variant: Oatmeal Linen (Price: $890, Stock: 3)");
    expect(productPrompt).not.toContain("White-glove assembly");
    expect(productPrompt).not.toContain("Prototype Bench");

    const servicePrompt = formatKnowledge({
      ...knowledge,
      category: "Professional services",
      offeringType: "services",
    });
    expect(servicePrompt).toContain("White-glove assembly");
    expect(servicePrompt).not.toContain("Walnut Sofa");

    expect(
      resolveOfferingMode({
        ...DEFAULT_SETTINGS.knowledge,
        category: "Beauty and personal care",
        offeringType: "products",
      }),
    ).toBe("services");
    expect(
      resolveOfferingMode({
        ...DEFAULT_SETTINGS.knowledge,
        category: "Retail",
        offeringType: "products",
      }),
    ).toBe("products");
  });

  it("parses valid AI orderDraft payloads and safely ignores malformed drafts", () => {
    const valid = parseAgentOutput(
      JSON.stringify({
        reply: "Confirmed! Your order for 2 Walnut Sofas ($1,780) is in.",
        sentiment: "positive",
        intent: "create_orders",
        escalate: false,
        escalateReason: "",
        followUpRequired: false,
        orderDraft: {
          customerName: "Hannah",
          deliveryAddress: "14 Pine St",
          items: [
            { name: "Walnut Sofa", variant: "Oatmeal Linen", quantity: 2, unitPrice: "$890" },
          ],
        },
      }),
    );

    expect(valid.intent).toBe("create_orders");
    expect(valid.orderDraft?.items).toHaveLength(1);
    expect(valid.orderDraft?.items[0]?.quantity).toBe(2);

    const malformed = parseAgentOutput(
      JSON.stringify({
        reply: "How many would you like?",
        sentiment: "neutral",
        intent: "answer_questions",
        orderDraft: { items: [] },
      }),
    );
    expect(malformed.reply).toBe("How many would you like?");
    expect(malformed.orderDraft).toBeNull();
  });

  it("creates orders, computes totals, deducts variant stock on confirm, and restores on cancel", () => {
    const baseKnowledge = {
      ...DEFAULT_SETTINGS.knowledge,
      productsStructured: [
        {
          id: "prod_1",
          name: "Walnut Sofa",
          description: "",
          price: "$890",
          stock: "4",
          variants: [{ name: "Oatmeal Linen", price: "$890", stock: "3" }],
        },
      ],
    };

    const { knowledge: afterConfirm, order } = createOrderInKnowledge(
      baseKnowledge,
      {
        customerName: "Daniel Kim",
        customerPhone: "+14155550192",
        whatsappJid: "14155550192@s.whatsapp.net",
        conversationId: "conv_1",
        status: "confirmed",
        source: "ai_agent",
        items: [{ name: "Walnut Sofa", variant: "Oatmeal Linen", quantity: 2 }],
      },
      "2026-12-17T10:00:00Z",
    );

    expect(order.orderNumber).toBe("#1001");
    expect(order.total).toBe("$1,780");
    expect(order.stockDeducted).toBe(true);
    expect(afterConfirm.productsStructured[0]?.variants[0]?.stock).toBe("1");
    expect(afterConfirm.customers).toHaveLength(1);

    const afterCancel = updateOrderStatusInKnowledge(
      afterConfirm,
      order.id,
      "cancelled",
      "refunded",
      "2026-12-17T10:05:00Z",
    );
    expect(afterCancel.productsStructured[0]?.variants[0]?.stock).toBe("3");
    expect(afterCancel.orders[0]?.status).toBe("cancelled");
    expect(afterCancel.orders[0]?.stockDeducted).toBe(false);
  });

  it("merges WhatsApp conversations with saved customers and order totals", () => {
    const directory = mergeCustomersDirectory({
      savedCustomers: [
        {
          id: "cust_1",
          name: "Hannah",
          phone: "+1 415 555 0148",
          address: "742 Evergreen",
          tags: ["VIP"],
          createdAt: "2026-12-16T09:00:00Z",
          updatedAt: "2026-12-16T09:00:00Z",
        },
      ],
      conversations: [
        {
          id: "conv_1",
          whatsapp_jid: "14155550148@s.whatsapp.net",
          contact_name: "Hannah P",
          last_message_at: "2026-12-17T08:00:00Z",
          handling: "default",
          sentiment: "positive",
        },
        {
          id: "conv_group",
          whatsapp_jid: "123456@g.us",
          contact_name: "Team Group",
          last_message_at: "2026-12-17T08:00:00Z",
          handling: "human",
          sentiment: null,
        },
      ],
      orders: [
        {
          id: "ord_1",
          orderNumber: "#1001",
          customerName: "Hannah",
          customerPhone: "+14155550148",
          items: [{ itemType: "product", name: "Walnut Sofa", quantity: 1, unitPrice: "$890" }],
          total: "$890",
          status: "fulfilled",
          paymentStatus: "paid",
          source: "ai_agent",
          createdAt: "2026-12-17T07:00:00Z",
          updatedAt: "2026-12-17T07:00:00Z",
        },
      ],
    });

    expect(directory).toHaveLength(1);
    expect(directory[0]?.conversationId).toBe("conv_1");
    expect(directory[0]?.orderCount).toBe(1);
    expect(directory[0]?.totalSpend).toBe("$890");
  });

  it("imports legacy Business profile product/service text and handles default settings fallback", () => {
    const products = parseLegacyProductsText(
      "Oak Desk — Solid wood — $450 — 6 in stock\nChair - $120",
    );
    expect(products).toHaveLength(2);
    expect(products[0]?.price).toBe("$450");
    expect(products[0]?.stock).toBe("6");

    const services = parseLegacyServicesText("Design consultation — 1 hour session — $95");
    expect(services).toHaveLength(1);
    expect(services[0]?.price).toBe("$95");

    const parsed = parseSettingsRow(null);
    expect(parsed.knowledge.orders).toEqual([]);
    expect(parsed.knowledge.customers).toEqual([]);

    const rows = flattenInventoryRows(products);
    expect(rows).toHaveLength(2);
  });
});
