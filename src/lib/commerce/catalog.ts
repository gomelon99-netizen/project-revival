import type {
  AgentSettings,
  BusinessProduct,
  BusinessService,
  CommerceCustomer,
  CommerceOrder,
  OrderItem,
  OrderStatus,
  PaymentStatus,
} from "@/lib/agent/types";

export interface ConversationContactSummary {
  id: string;
  whatsapp_jid: string;
  contact_name: string | null;
  last_message_at: string | null;
  handling: string;
  sentiment: string | null;
}

export interface UnifiedCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  whatsappJid: string | null;
  conversationId: string | null;
  address: string;
  tags: string[];
  notes: string;
  orderCount: number;
  totalSpend: string;
  lastOrderAt: string | null;
  lastChatAt: string | null;
  savedRecordId: string | null;
}

export interface InventorySkuRow {
  rowKey: string;
  productIndex: number;
  variantIndex: number | null;
  productName: string;
  variantName: string | null;
  sku: string;
  category: string;
  price: string;
  stock: string;
  numericStock: number | null;
  threshold: number;
  health: "out" | "low" | "in_stock" | "untracked";
  status: "active" | "draft" | "archived";
}

export function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function phoneFromJid(jid: string | null | undefined): string {
  if (!jid) return "";
  const raw = jid.split("@")[0] ?? "";
  const digits = raw.replace(/\D/g, "");
  return digits ? `+${digits}` : raw;
}

export function normalizePhoneKey(phone: string | null | undefined): string {
  return (phone ?? "").replace(/\D/g, "");
}

export function isPopulatedProduct(product: BusinessProduct): boolean {
  return Boolean(
    product.name.trim() ||
    product.description.trim() ||
    product.price.trim() ||
    product.stock.trim() ||
    product.variants.some(
      (variant) => variant.name.trim() || variant.price.trim() || variant.stock.trim(),
    ),
  );
}

export interface BusinessCategoryOption {
  value: string;
  group: "goods" | "services" | "other";
  defaultOfferingType: "products" | "services";
  hint: string;
}

export const BUSINESS_CATEGORY_OPTIONS: readonly BusinessCategoryOption[] = [
  // Goods / Physical products
  {
    value: "Retail",
    group: "goods",
    defaultOfferingType: "products",
    hint: "Shop, boutique, general store",
  },
  {
    value: "Food and drink",
    group: "goods",
    defaultOfferingType: "products",
    hint: "Bakery, cafe, restaurant, groceries",
  },
  {
    value: "Electronics and gadgets",
    group: "goods",
    defaultOfferingType: "products",
    hint: "Phones, computers, accessories",
  },
  {
    value: "Fashion and beauty products",
    group: "goods",
    defaultOfferingType: "products",
    hint: "Apparel, footwear, cosmetics",
  },
  {
    value: "Handmade and crafts",
    group: "goods",
    defaultOfferingType: "products",
    hint: "Custom items, decor, art",
  },
  {
    value: "Wholesale and distribution",
    group: "goods",
    defaultOfferingType: "products",
    hint: "Bulk inventory & B2B supply",
  },
  // Services / Appointments
  {
    value: "Beauty and personal care",
    group: "services",
    defaultOfferingType: "services",
    hint: "Salon, barber, spa, nails",
  },
  {
    value: "Health and wellness",
    group: "services",
    defaultOfferingType: "services",
    hint: "Clinic, dental, therapy, fitness",
  },
  {
    value: "Professional services",
    group: "services",
    defaultOfferingType: "services",
    hint: "Consulting, legal, accounting, agency",
  },
  {
    value: "Home and trades",
    group: "services",
    defaultOfferingType: "services",
    hint: "Cleaning, plumbing, electrical, repair",
  },
  {
    value: "Education",
    group: "services",
    defaultOfferingType: "services",
    hint: "Tutoring, coaching, classes",
  },
  {
    value: "Hospitality and travel",
    group: "services",
    defaultOfferingType: "services",
    hint: "Hotels, stays, tours, rentals",
  },
  {
    value: "Events and entertainment",
    group: "services",
    defaultOfferingType: "services",
    hint: "Photography, planning, DJ, venues",
  },
  {
    value: "Automotive and repair",
    group: "services",
    defaultOfferingType: "services",
    hint: "Mechanic, detailing, servicing",
  },
  // Flexible / Other
  {
    value: "Nonprofit",
    group: "other",
    defaultOfferingType: "services",
    hint: "Community, charity, organization",
  },
  {
    value: "Other",
    group: "other",
    defaultOfferingType: "products",
    hint: "Tell us if you sell goods or services",
  },
] as const;

export const GOODS_BUSINESS_CATEGORIES = new Set(
  BUSINESS_CATEGORY_OPTIONS.filter((item) => item.group === "goods").map((item) =>
    item.value.toLowerCase(),
  ),
);

export const SERVICE_BUSINESS_CATEGORIES = new Set(
  BUSINESS_CATEGORY_OPTIONS.filter((item) => item.group === "services").map((item) =>
    item.value.toLowerCase(),
  ),
);

export function offeringTypeForCategory(category: string): "products" | "services" | null {
  const normalized = category.trim().toLowerCase();
  if (!normalized) return null;
  if (SERVICE_BUSINESS_CATEGORIES.has(normalized)) return "services";
  if (GOODS_BUSINESS_CATEGORIES.has(normalized)) return "products";
  return null;
}

export function resolveOfferingMode(
  knowledge: Pick<
    AgentSettings["knowledge"],
    | "category"
    | "offeringType"
    | "productsStructured"
    | "servicesStructured"
    | "products"
    | "services"
  >,
): "products" | "services" {
  const category = knowledge.category.trim().toLowerCase();
  const hasProducts =
    knowledge.productsStructured.some(isPopulatedProduct) || Boolean(knowledge.products.trim());
  const hasServices =
    knowledge.servicesStructured.some(isPopulatedService) || Boolean(knowledge.services.trim());

  if (knowledge.offeringType === "services") return "services";
  if (SERVICE_BUSINESS_CATEGORIES.has(category) && !hasProducts) return "services";
  if (GOODS_BUSINESS_CATEGORIES.has(category) && !hasServices) return "products";
  if (!hasProducts && hasServices && !GOODS_BUSINESS_CATEGORIES.has(category)) {
    return "services";
  }
  return "products";
}

export function isPopulatedService(service: BusinessService): boolean {
  return Boolean(service.name.trim() || service.description.trim() || service.price.trim());
}

export function parseStockCount(stock: string): number | null {
  const trimmed = stock.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return Number.parseInt(trimmed, 10);
  const leading = /^(\d+)\s*(?:left|in\s*stock|units?|pcs?|available)?$/i.exec(trimmed);
  if (leading?.[1]) return Number.parseInt(leading[1], 10);
  return null;
}

export function stockHealth(
  stock: string,
  threshold = 5,
): "out" | "low" | "in_stock" | "untracked" {
  const count = parseStockCount(stock);
  if (count === null) return "untracked";
  if (count <= 0) return "out";
  if (count <= threshold) return "low";
  return "in_stock";
}

export function parsePriceValue(
  priceText: string,
): { amount: number; prefix: string; decimals: number } | null {
  const trimmed = priceText.trim();
  if (!trimmed) return null;
  const match = /^([^\d.-]*)\s*(-?[\d,]+(?:\.(\d+))?)/.exec(trimmed);
  if (!match?.[2]) return null;
  const numeric = Number.parseFloat(match[2].replace(/,/g, ""));
  if (!Number.isFinite(numeric)) return null;
  const prefix = match[1]?.trim() ? `${match[1].trim()}${match[1].includes(" ") ? " " : ""}` : "";
  const decimals = match[3] ? Math.min(match[3].length, 2) : 0;
  return { amount: numeric, prefix, decimals };
}

export function formatMoney(amount: number, prefix = "$", decimals = 0): string {
  const rounded = decimals > 0 ? amount.toFixed(decimals) : Math.round(amount).toString();
  const [whole, frac] = rounded.split(".");
  const formattedWhole = Number(whole).toLocaleString("en-US");
  const numPart = frac !== undefined ? `${formattedWhole}.${frac}` : formattedWhole;
  return prefix ? `${prefix}${numPart}` : numPart;
}

export interface CurrencyOption {
  code: string;
  label: string;
  symbol: string;
}

export const CURRENCY_OPTIONS: readonly CurrencyOption[] = [
  { code: "USD", label: "US Dollar (USD)", symbol: "$" },
  { code: "EUR", label: "Euro (EUR)", symbol: "€" },
  { code: "GBP", label: "British Pound (GBP)", symbol: "£" },
  { code: "KES", label: "Kenyan Shilling (KES)", symbol: "KSh " },
  { code: "NGN", label: "Nigerian Naira (NGN)", symbol: "₦" },
  { code: "GHS", label: "Ghanaian Cedi (GHS)", symbol: "GH₵" },
  { code: "ZAR", label: "South African Rand (ZAR)", symbol: "R" },
  { code: "UGX", label: "Ugandan Shilling (UGX)", symbol: "USh " },
  { code: "TZS", label: "Tanzanian Shilling (TZS)", symbol: "TSh " },
  { code: "RWF", label: "Rwandan Franc (RWF)", symbol: "RF " },
  { code: "INR", label: "Indian Rupee (INR)", symbol: "₹" },
  { code: "AED", label: "UAE Dirham (AED)", symbol: "AED " },
  { code: "CAD", label: "Canadian Dollar (CAD)", symbol: "CA$" },
  { code: "AUD", label: "Australian Dollar (AUD)", symbol: "A$" },
  { code: "JPY", label: "Japanese Yen (JPY)", symbol: "¥" },
  { code: "BRL", label: "Brazilian Real (BRL)", symbol: "R$" },
  { code: "MXN", label: "Mexican Peso (MXN)", symbol: "MX$" },
] as const;

export function currencySymbolFor(code?: string | null): string {
  const normalized = (code ?? "").trim().toUpperCase();
  const found = CURRENCY_OPTIONS.find((opt) => opt.code === normalized);
  if (found) return found.symbol;
  if (normalized) return `${normalized} `;
  return "$";
}

export function computeProductProfit(
  priceText: string,
  costText?: string,
  defaultPrefix = "$",
): { profit: number; profitFormatted: string; marginPct: number } | null {
  if (!costText?.trim()) return null;
  const price = parsePriceValue(priceText);
  const cost = parsePriceValue(costText);
  if (!price || !cost || price.amount <= 0) return null;
  const profit = price.amount - cost.amount;
  const prefix = price.prefix || cost.prefix || defaultPrefix;
  const decimals = Math.max(price.decimals, cost.decimals);
  const marginPct = (profit / price.amount) * 100;
  const sign = profit < 0 ? "-" : "";
  const formattedAbs = formatMoney(Math.abs(profit), prefix, decimals);
  return {
    profit,
    profitFormatted: `${sign}${formattedAbs}`,
    marginPct,
  };
}

export function computeDiscountPercent(priceText: string, compareAtText?: string): number | null {
  if (!compareAtText?.trim()) return null;
  const price = parsePriceValue(priceText);
  const compareAt = parsePriceValue(compareAtText);
  if (!price || !compareAt || compareAt.amount <= price.amount || compareAt.amount <= 0) {
    return null;
  }
  return Math.round(((compareAt.amount - price.amount) / compareAt.amount) * 100);
}

export function formatOrderTotal(items: OrderItem[], defaultPrefix = "$"): string {
  let sum = 0;
  let prefix: string | null = null;
  let maxDecimals = 0;
  let anyParsed = false;

  for (const item of items) {
    const parsed = parsePriceValue(item.unitPrice);
    if (!parsed) continue;
    anyParsed = true;
    if (prefix === null && parsed.prefix) prefix = parsed.prefix;
    if (parsed.decimals > maxDecimals) maxDecimals = parsed.decimals;
    sum += parsed.amount * Math.max(1, item.quantity);
  }

  if (!anyParsed) return "TBD";
  return formatMoney(sum, prefix ?? defaultPrefix, maxDecimals);
}

export function nextOrderNumber(orders: CommerceOrder[]): string {
  let maxNum = 1000;
  for (const order of orders) {
    const match = /(\d+)/.exec(order.orderNumber);
    if (match?.[1]) {
      const value = Number.parseInt(match[1], 10);
      if (Number.isFinite(value) && value > maxNum) maxNum = value;
    }
  }
  return `#${maxNum + 1}`;
}

export function flattenInventoryRows(products: BusinessProduct[]): InventorySkuRow[] {
  const rows: InventorySkuRow[] = [];
  products.forEach((product, productIndex) => {
    if (!isPopulatedProduct(product)) return;
    const threshold = product.lowStockThreshold ?? 5;
    const status = product.status ?? "active";
    if (product.variants.length === 0) {
      const count = parseStockCount(product.stock);
      rows.push({
        rowKey: `${productIndex}-base`,
        productIndex,
        variantIndex: null,
        productName: product.name || `Product ${productIndex + 1}`,
        variantName: null,
        sku: product.sku?.trim() || "—",
        category: product.category?.trim() || "General",
        price: product.price || "—",
        stock: product.stock || "Untracked",
        numericStock: count,
        threshold,
        health: stockHealth(product.stock, threshold),
        status,
      });
      return;
    }

    product.variants.forEach((variant, variantIndex) => {
      const effectiveStock = variant.stock.trim() || product.stock;
      const effectivePrice = variant.price.trim() || product.price;
      const count = parseStockCount(effectiveStock);
      rows.push({
        rowKey: `${productIndex}-v-${variantIndex}`,
        productIndex,
        variantIndex,
        productName: product.name || `Product ${productIndex + 1}`,
        variantName: variant.name || `Variant ${variantIndex + 1}`,
        sku: variant.sku?.trim() || product.sku?.trim() || "—",
        category: product.category?.trim() || "General",
        price: effectivePrice || "—",
        stock: effectiveStock || "Untracked",
        numericStock: count,
        threshold,
        health: stockHealth(effectiveStock, threshold),
        status,
      });
    });
  });
  return rows;
}

export function matchCatalogItemPrice(
  knowledge: AgentSettings["knowledge"],
  itemName: string,
  variantName?: string | undefined,
): {
  itemId?: string | undefined;
  itemType: "product" | "service";
  unitPrice: string;
  matchedName: string;
} {
  const needle = itemName.trim().toLowerCase();
  const variantNeedle = variantName?.trim().toLowerCase() ?? "";

  for (const product of knowledge.productsStructured) {
    if (!isPopulatedProduct(product)) continue;
    const pname = product.name.trim().toLowerCase();
    if (pname === needle || pname.includes(needle) || needle.includes(pname)) {
      if (variantNeedle && product.variants.length > 0) {
        const matchedVariant = product.variants.find((variant) =>
          variant.name.trim().toLowerCase().includes(variantNeedle),
        );
        if (matchedVariant) {
          return {
            itemId: product.id,
            itemType: "product",
            unitPrice: matchedVariant.price.trim() || product.price.trim(),
            matchedName: product.name.trim(),
          };
        }
      }
      return {
        itemId: product.id,
        itemType: "product",
        unitPrice: product.price.trim(),
        matchedName: product.name.trim(),
      };
    }
  }

  for (const service of knowledge.servicesStructured) {
    if (!isPopulatedService(service)) continue;
    const sname = service.name.trim().toLowerCase();
    if (sname === needle || sname.includes(needle) || needle.includes(sname)) {
      return {
        itemId: service.id,
        itemType: "service",
        unitPrice: service.price.trim(),
        matchedName: service.name.trim(),
      };
    }
  }

  return { itemType: "product", unitPrice: "", matchedName: itemName.trim() };
}

export function applyStockAdjustment(
  products: BusinessProduct[],
  items: OrderItem[],
  direction: "deduct" | "restore",
): BusinessProduct[] {
  const deltaSign = direction === "deduct" ? -1 : 1;
  return products.map((product) => {
    if (!isPopulatedProduct(product)) return product;
    const pName = product.name.trim().toLowerCase();
    const matchingItems = items.filter((item) => {
      if (item.itemType !== "product") return false;
      if (item.itemId && product.id && item.itemId === product.id) return true;
      const needle = item.name.trim().toLowerCase();
      return Boolean(
        pName && (pName === needle || pName.includes(needle) || needle.includes(pName)),
      );
    });
    if (matchingItems.length === 0) return product;

    let nextProduct = { ...product, variants: product.variants.map((variant) => ({ ...variant })) };
    for (const item of matchingItems) {
      const qty = Math.max(1, item.quantity);
      const variantNeedle = item.variant?.trim().toLowerCase();
      if (variantNeedle && nextProduct.variants.length > 0) {
        let matched = false;
        nextProduct = {
          ...nextProduct,
          variants: nextProduct.variants.map((variant) => {
            if (!matched && variant.name.trim().toLowerCase().includes(variantNeedle)) {
              matched = true;
              const current = parseStockCount(variant.stock);
              if (current !== null) {
                return { ...variant, stock: String(Math.max(0, current + deltaSign * qty)) };
              }
            }
            return variant;
          }),
        };
        if (matched) continue;
      }

      const current = parseStockCount(nextProduct.stock);
      if (current !== null) {
        nextProduct = { ...nextProduct, stock: String(Math.max(0, current + deltaSign * qty)) };
      }
    }
    return nextProduct;
  });
}

export function upsertCustomerRecord(
  customers: CommerceCustomer[],
  input: {
    name: string;
    phone: string;
    email?: string | undefined;
    whatsappJid?: string | undefined;
    conversationId?: string | undefined;
    address?: string | undefined;
    notes?: string | undefined;
  },
  nowIso: string,
): { customers: CommerceCustomer[]; customerId: string } {
  const phoneKey = normalizePhoneKey(input.phone || phoneFromJid(input.whatsappJid));
  const jid = input.whatsappJid?.trim();
  const existingIndex = customers.findIndex(
    (customer) =>
      (jid && customer.whatsappJid === jid) ||
      (phoneKey && normalizePhoneKey(customer.phone) === phoneKey) ||
      (input.conversationId && customer.conversationId === input.conversationId),
  );

  const existing = existingIndex >= 0 ? customers[existingIndex] : undefined;
  if (existing) {
    const updated: CommerceCustomer = {
      ...existing,
      name: input.name.trim() || existing.name,
      phone: input.phone.trim() || existing.phone,
      email: input.email?.trim() || existing.email,
      whatsappJid: jid || existing.whatsappJid,
      conversationId: input.conversationId || existing.conversationId,
      address: input.address?.trim() || existing.address,
      notes: input.notes?.trim() || existing.notes,
      updatedAt: nowIso,
    };
    const next = [...customers];
    next[existingIndex] = updated;
    return { customers: next, customerId: existing.id };
  }

  const created: CommerceCustomer = {
    id: makeId("cust"),
    name: input.name.trim() || input.phone.trim() || "Customer",
    phone: input.phone.trim() || phoneFromJid(input.whatsappJid),
    email: input.email?.trim() || undefined,
    whatsappJid: jid || undefined,
    conversationId: input.conversationId || undefined,
    address: input.address?.trim() || undefined,
    tags: [],
    notes: input.notes?.trim() || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return { customers: [created, ...customers], customerId: created.id };
}

export function createOrderInKnowledge(
  knowledge: AgentSettings["knowledge"],
  input: {
    customerName: string;
    customerPhone: string;
    conversationId?: string | undefined;
    whatsappJid?: string | undefined;
    deliveryAddress?: string | undefined;
    notes?: string | undefined;
    status: OrderStatus;
    paymentStatus?: PaymentStatus | undefined;
    source: "manual" | "ai_agent";
    items: {
      itemId?: string | undefined;
      itemType?: "product" | "service" | undefined;
      name: string;
      variant?: string | undefined;
      quantity: number;
      unitPrice?: string | undefined;
    }[];
  },
  nowIso = new Date().toISOString(),
): { knowledge: AgentSettings["knowledge"]; order: CommerceOrder } {
  const normalizedItems: OrderItem[] = input.items.map((item) => {
    const matched = matchCatalogItemPrice(knowledge, item.name, item.variant);
    return {
      itemId: item.itemId ?? matched.itemId,
      itemType: item.itemType ?? matched.itemType,
      name: matched.matchedName || item.name.trim(),
      variant: item.variant?.trim() || undefined,
      quantity: Math.max(1, Math.floor(item.quantity)),
      unitPrice: item.unitPrice?.trim() || matched.unitPrice || "0",
    };
  });

  const customerResult = upsertCustomerRecord(
    knowledge.customers ?? [],
    {
      name: input.customerName,
      phone: input.customerPhone,
      whatsappJid: input.whatsappJid,
      conversationId: input.conversationId,
      address: input.deliveryAddress,
    },
    nowIso,
  );

  const shouldDeduct = input.status !== "pending" && input.status !== "cancelled";
  const nextProducts = shouldDeduct
    ? applyStockAdjustment(knowledge.productsStructured, normalizedItems, "deduct")
    : knowledge.productsStructured;

  const existingOrders = knowledge.orders ?? [];
  const order: CommerceOrder = {
    id: makeId("ord"),
    orderNumber: nextOrderNumber(existingOrders),
    customerName: input.customerName.trim() || input.customerPhone.trim() || "Customer",
    customerPhone: input.customerPhone.trim() || phoneFromJid(input.whatsappJid),
    customerId: customerResult.customerId,
    conversationId: input.conversationId || undefined,
    whatsappJid: input.whatsappJid || undefined,
    items: normalizedItems,
    total: formatOrderTotal(normalizedItems, currencySymbolFor(knowledge.currency)),
    status: input.status,
    paymentStatus: input.paymentStatus ?? "unpaid",
    source: input.source,
    stockDeducted: shouldDeduct,
    deliveryAddress: input.deliveryAddress?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    order,
    knowledge: {
      ...knowledge,
      productsStructured: nextProducts,
      customers: customerResult.customers,
      orders: [order, ...existingOrders].slice(0, 200),
    },
  };
}

export function updateOrderStatusInKnowledge(
  knowledge: AgentSettings["knowledge"],
  orderId: string,
  nextStatus: OrderStatus,
  nextPaymentStatus?: PaymentStatus,
  nowIso = new Date().toISOString(),
): AgentSettings["knowledge"] {
  const existingOrders = knowledge.orders ?? [];
  const target = existingOrders.find((order) => order.id === orderId);
  if (!target) return knowledge;

  let nextProducts = knowledge.productsStructured;
  let nextDeducted = Boolean(target.stockDeducted);

  if (nextStatus === "cancelled" && nextDeducted) {
    nextProducts = applyStockAdjustment(nextProducts, target.items, "restore");
    nextDeducted = false;
  } else if (nextStatus !== "pending" && nextStatus !== "cancelled" && !nextDeducted) {
    nextProducts = applyStockAdjustment(nextProducts, target.items, "deduct");
    nextDeducted = true;
  }

  return {
    ...knowledge,
    productsStructured: nextProducts,
    orders: existingOrders.map((order) =>
      order.id === orderId
        ? {
            ...order,
            status: nextStatus,
            paymentStatus: nextPaymentStatus ?? order.paymentStatus,
            stockDeducted: nextDeducted,
            updatedAt: nowIso,
          }
        : order,
    ),
  };
}

export function parseLegacyProductsText(raw: string): BusinessProduct[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line
        .split(/\s+[—–-]\s+|\s*\|\s*/)
        .map((part) => part.trim())
        .filter(Boolean);
      const name = parts[0] ?? line.slice(0, 80);
      let price = "";
      let stock = "";
      const rest: string[] = [];
      for (const part of parts.slice(1)) {
        if (!price && /(?:^\$|usd|eur|gbp|ksh|kes|\d+(?:\.\d{2})?$)/i.test(part)) {
          price = part;
        } else if (!stock && /(?:in stock|stock|units?|available|made to order)/i.test(part)) {
          const num = /(\d+)/.exec(part);
          stock = num?.[1] ?? part;
        } else {
          rest.push(part);
        }
      }
      return {
        id: makeId("prod"),
        name,
        description: rest.join(" — "),
        price,
        stock,
        status: "active",
        variants: [],
      };
    });
}

export function parseLegacyServicesText(raw: string): BusinessService[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line
        .split(/\s+[—–-]\s+|\s*\|\s*/)
        .map((part) => part.trim())
        .filter(Boolean);
      const name = parts[0] ?? line.slice(0, 80);
      let price = "";
      const rest: string[] = [];
      for (const part of parts.slice(1)) {
        if (!price && /(?:^\$|usd|eur|gbp|ksh|kes|\d+(?:\.\d{2})?$)/i.test(part)) {
          price = part;
        } else {
          rest.push(part);
        }
      }
      return {
        id: makeId("svc"),
        name,
        description: rest.join(" — "),
        price,
        status: "active",
      };
    });
}

export function mergeCustomersDirectory({
  savedCustomers,
  conversations,
  orders,
  currencyPrefix = "$",
}: {
  savedCustomers: CommerceCustomer[];
  conversations: ConversationContactSummary[];
  orders: CommerceOrder[];
  currencyPrefix?: string | undefined;
}): UnifiedCustomer[] {
  const zeroSpend = formatMoney(0, currencyPrefix);
  const byKey = new Map<string, UnifiedCustomer>();

  const keyFor = (input: {
    whatsappJid?: string | null | undefined;
    phone?: string | null | undefined;
    id: string;
  }) => {
    const phoneDigits = normalizePhoneKey(input.phone || phoneFromJid(input.whatsappJid));
    if (phoneDigits) return `phone:${phoneDigits}`;
    if (input.whatsappJid) return `jid:${input.whatsappJid}`;
    return `id:${input.id}`;
  };

  for (const saved of savedCustomers) {
    const key = keyFor({ whatsappJid: saved.whatsappJid, phone: saved.phone, id: saved.id });
    byKey.set(key, {
      id: saved.id,
      name: saved.name || saved.phone || "Customer",
      phone: saved.phone || phoneFromJid(saved.whatsappJid) || "—",
      email: saved.email ?? "",
      whatsappJid: saved.whatsappJid ?? null,
      conversationId: saved.conversationId ?? null,
      address: saved.address ?? "",
      tags: saved.tags ?? [],
      notes: saved.notes ?? "",
      orderCount: 0,
      totalSpend: zeroSpend,
      lastOrderAt: null,
      lastChatAt: null,
      savedRecordId: saved.id,
    });
  }

  for (const conv of conversations) {
    if (conv.whatsapp_jid.endsWith("@g.us")) continue;
    const phone = phoneFromJid(conv.whatsapp_jid);
    const key = keyFor({ whatsappJid: conv.whatsapp_jid, phone, id: conv.id });
    const existing = byKey.get(key);
    if (existing) {
      existing.whatsappJid = existing.whatsappJid ?? conv.whatsapp_jid;
      existing.conversationId = existing.conversationId ?? conv.id;
      existing.lastChatAt = conv.last_message_at;
      if (
        conv.contact_name &&
        (!existing.name || existing.name === existing.phone || existing.name === "Customer")
      ) {
        existing.name = conv.contact_name;
      }
    } else {
      byKey.set(key, {
        id: `wa_${conv.id}`,
        name: conv.contact_name?.trim() || phone || "WhatsApp contact",
        phone: phone || "—",
        email: "",
        whatsappJid: conv.whatsapp_jid,
        conversationId: conv.id,
        address: "",
        tags: ["WhatsApp"],
        notes: "",
        orderCount: 0,
        totalSpend: zeroSpend,
        lastOrderAt: null,
        lastChatAt: conv.last_message_at,
        savedRecordId: null,
      });
    }
  }

  const totalsByKey = new Map<
    string,
    { count: number; amount: number; prefix: string; lastAt: string | null }
  >();
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const key = keyFor({
      whatsappJid: order.whatsappJid,
      phone: order.customerPhone,
      id: order.customerId ?? order.id,
    });
    const parsed = parsePriceValue(order.total);
    const entry = totalsByKey.get(key) ?? {
      count: 0,
      amount: 0,
      prefix: currencyPrefix,
      lastAt: null,
    };
    entry.count += 1;
    if (parsed) {
      entry.amount += parsed.amount;
      if (parsed.prefix) entry.prefix = parsed.prefix;
    }
    if (!entry.lastAt || order.createdAt > entry.lastAt) entry.lastAt = order.createdAt;
    totalsByKey.set(key, entry);

    if (!byKey.has(key)) {
      byKey.set(key, {
        id: order.customerId ?? `ord_${order.id}`,
        name: order.customerName,
        phone: order.customerPhone || "—",
        email: "",
        whatsappJid: order.whatsappJid ?? null,
        conversationId: order.conversationId ?? null,
        address: order.deliveryAddress ?? "",
        tags: [],
        notes: "",
        orderCount: 0,
        totalSpend: zeroSpend,
        lastOrderAt: null,
        lastChatAt: null,
        savedRecordId: null,
      });
    }
  }

  for (const [key, customer] of byKey) {
    const stats = totalsByKey.get(key);
    if (stats) {
      customer.orderCount = stats.count;
      customer.totalSpend = formatMoney(stats.amount, stats.prefix);
      customer.lastOrderAt = stats.lastAt;
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const aTime = a.lastOrderAt ?? a.lastChatAt ?? "";
    const bTime = b.lastOrderAt ?? b.lastChatAt ?? "";
    if (aTime !== bTime) return bTime.localeCompare(aTime);
    return a.name.localeCompare(b.name);
  });
}
