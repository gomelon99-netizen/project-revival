import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowUpRight,
  Boxes,
  Briefcase,
  Building2,
  Download,
  Eye,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Minus,
  Package,
  PanelLeft,
  Plus,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
  BusinessProfileSection,
  type BusinessProfileActionHandle,
} from "@/components/commerce/business-profile-section";
import { CustomerDialog } from "@/components/commerce/customer-dialog";
import { OrderDialog } from "@/components/commerce/order-dialog";
import { OverviewAnalytics } from "@/components/commerce/overview-analytics";
import { ProductDialog } from "@/components/commerce/product-dialog";
import { RevenueDashboard } from "@/components/commerce/revenue-dashboard";
import { ServiceDialog } from "@/components/commerce/service-dialog";
import { StockDialog, type StockAdjustmentUpdate } from "@/components/commerce/stock-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useSignOut } from "@/hooks/use-sign-out";
import { saveAgentSettings } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY, agentSettingsQuery } from "@/lib/agent/queries";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type AgentSettings,
  type BusinessProduct,
  type BusinessService,
  type CommerceCustomer,
  type CommerceOrder,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/agent/types";
import {
  computeDiscountPercent,
  computeProductProfit,
  createOrderInKnowledge,
  currencySymbolFor,
  flattenInventoryRows,
  formatMoney,
  isPopulatedProduct,
  isPopulatedService,
  mergeCustomersDirectory,
  parseLegacyProductsText,
  parseLegacyServicesText,
  parsePriceValue,
  parseStockCount,
  resolveOfferingMode,
  stockHealth,
  updateOrderStatusInKnowledge,
  upsertCustomerRecord,
  type UnifiedCustomer,
} from "@/lib/commerce/catalog";
import { evictBrowserImageCache } from "@/lib/commerce/image-upload";
import { deleteServiceImage } from "@/lib/commerce/media.functions";
import { conversationsQuery } from "@/lib/inbox-queries";
import { cn } from "@/lib/utils";

type CommerceMenu =
  | "overview"
  | "products"
  | "services"
  | "inventory"
  | "orders"
  | "revenue"
  | "customers"
  | "profile";

const VALID_MENUS: readonly CommerceMenu[] = [
  "overview",
  "products",
  "services",
  "inventory",
  "orders",
  "revenue",
  "customers",
  "profile",
];

const NAV_ITEM_CLASS =
  "flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors";

export const Route = createFileRoute("/_authenticated/commerce")({
  validateSearch: (search: Record<string, unknown>): { menu?: CommerceMenu } => {
    const raw = search["menu"];
    if (typeof raw === "string" && (VALID_MENUS as readonly string[]).includes(raw)) {
      return { menu: raw as CommerceMenu };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Business — Relay" },
      {
        name: "description",
        content: "Manage your business profile, catalog, orders, and customers for your AI agent.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CommerceDashboardPage,
});

const STOCK_BADGE: Record<
  "out" | "low" | "in_stock" | "untracked",
  { label: string; dot: string; className: string }
> = {
  in_stock: {
    label: "In stock",
    dot: "bg-emerald-600",
    className: "text-foreground",
  },
  low: {
    label: "Low stock",
    dot: "bg-amber-500",
    className: "text-amber-700 dark:text-amber-400",
  },
  out: {
    label: "Out of stock",
    dot: "bg-red-600",
    className: "text-red-700 dark:text-red-400",
  },
  untracked: {
    label: "Custom",
    dot: "bg-muted-foreground/50",
    className: "text-muted-foreground",
  },
};

const ORDER_STATUS_CLASS: Record<OrderStatus, string> = {
  pending:
    "border-amber-200/90 bg-amber-50/80 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300",
  confirmed:
    "border-sky-200/90 bg-sky-50/80 text-sky-800 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-300",
  preparing: "border-border bg-secondary text-foreground",
  fulfilled:
    "border-emerald-200/90 bg-emerald-50/80 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300",
  cancelled:
    "border-red-200/90 bg-red-50/80 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300",
};

function orderStatusLabel(status: OrderStatus, isServices: boolean): string {
  if (!isServices) return status;
  switch (status) {
    case "pending":
      return "Pending";
    case "confirmed":
      return "Confirmed";
    case "preparing":
      return "In progress";
    case "fulfilled":
      return "Completed";
    case "cancelled":
      return "Cancelled";
  }
}

function paymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case "unpaid":
      return "Unpaid";
    case "pending_verification":
      return "Pending verification";
    case "paid":
      return "Paid";
    case "refunded":
      return "Refunded";
  }
}

const DISMISSED_SERVICE_NOTES_KEY = "relay:dismissed-service-notes";

function CommerceDashboardPage() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const signOut = useSignOut();
  const queryClient = useQueryClient();
  const settingsQuery = useQuery(agentSettingsQuery());
  const chatsQuery = useQuery(conversationsQuery(""));
  const saveSettings = useServerFn(saveAgentSettings);
  const removeServiceImg = useServerFn(deleteServiceImage);

  const routeSearch = Route.useSearch();
  const [menu, setMenu] = useState<CommerceMenu>(routeSearch.menu ?? "overview");

  useEffect(() => {
    if (routeSearch.menu) setMenu(routeSearch.menu);
  }, [routeSearch.menu]);
  const [search, setSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState<OrderStatus | "all">("all");
  const orderTabListRef = useRef<HTMLDivElement | null>(null);
  const orderTabRefs = useRef<Partial<Record<OrderStatus | "all", HTMLButtonElement | null>>>({});
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | "all">("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "ai_agent" | "manual">("all");
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [dismissedServiceNotes, setDismissedServiceNotes] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem(DISMISSED_SERVICE_NOTES_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileStatus, setProfileStatus] = useState({ dirty: false, saving: false });
  const profileActionRef = useRef<BusinessProfileActionHandle | null>(null);

  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<{
    item: BusinessProduct;
    index: number;
  } | null>(null);

  const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<{
    item: BusinessService;
    index: number;
  } | null>(null);

  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [presetOrderCustomer, setPresetOrderCustomer] = useState<UnifiedCustomer | null>(null);

  const [customerDialogOpen, setCustomerDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<UnifiedCustomer | null>(null);

  const [stockDialogOpen, setStockDialogOpen] = useState(false);
  const [stockDialogRowKey, setStockDialogRowKey] = useState<string | null>(null);
  const [inventoryFilter, setInventoryFilter] = useState<
    "all" | "in_stock" | "low" | "out" | "untracked"
  >("all");

  const [detailDrawerItem, setDetailDrawerItem] = useState<
    | { type: "product"; product: BusinessProduct; index: number }
    | { type: "service"; service: BusinessService; index: number }
    | { type: "order"; orderId: string }
    | null
  >(null);

  const settings = settingsQuery.data;
  const knowledge = settings?.knowledge;
  const currencyCode = knowledge?.currency || "USD";
  const currencyPrefix = currencySymbolFor(currencyCode);
  const offeringMode = knowledge ? resolveOfferingMode(knowledge) : "products";
  const isServices = offeringMode === "services";
  const orderSingular = isServices ? "booking" : "order";
  const orderPlural = isServices ? "bookings" : "orders";
  const ordersTitle = isServices ? "Bookings" : "Orders";

  const sidebarMenus = useMemo(() => {
    const items: { id: CommerceMenu; label: string; icon: typeof LayoutDashboard }[] = [
      { id: "overview", label: "Overview", icon: LayoutDashboard },
      ...(offeringMode === "products"
        ? ([
            { id: "products", label: "Products", icon: Package },
            { id: "inventory", label: "Inventory", icon: Boxes },
          ] as const)
        : ([{ id: "services", label: "Services", icon: Briefcase }] as const)),
      {
        id: "orders",
        label: offeringMode === "services" ? "Bookings" : "Orders",
        icon: ShoppingBag,
      },
      { id: "revenue", label: "Revenue", icon: Wallet },
      { id: "customers", label: "Customers", icon: Users },
      { id: "profile", label: "Business profile", icon: Building2 },
    ];
    return items;
  }, [offeringMode]);

  const activeMenu: CommerceMenu = sidebarMenus.some((m) => m.id === menu) ? menu : "overview";

  useEffect(() => {
    if (activeMenu !== "profile" && profileEditing) {
      setProfileEditing(false);
    }
  }, [activeMenu, profileEditing]);

  const productsWithIndex = useMemo(() => {
    if (!knowledge) return [];
    return knowledge.productsStructured
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => isPopulatedProduct(item));
  }, [knowledge]);

  const servicesWithIndex = useMemo(() => {
    if (!knowledge) return [];
    return knowledge.servicesStructured
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => isPopulatedService(item));
  }, [knowledge]);

  const inventoryRows = useMemo(
    () => (knowledge ? flattenInventoryRows(knowledge.productsStructured) : []),
    [knowledge],
  );

  const orders = useMemo(() => knowledge?.orders ?? [], [knowledge?.orders]);
  const selectedOrder = useMemo(
    () =>
      detailDrawerItem?.type === "order"
        ? (orders.find((o) => o.id === detailDrawerItem.orderId) ?? null)
        : null,
    [detailDrawerItem, orders],
  );

  const unifiedCustomers = useMemo(
    () =>
      mergeCustomersDirectory({
        savedCustomers: knowledge?.customers ?? [],
        conversations: chatsQuery.data ?? [],
        orders,
        currencyPrefix,
      }),
    [knowledge?.customers, chatsQuery.data, orders, currencyPrefix],
  );

  const persistKnowledge = async (
    updater: (prev: AgentSettings["knowledge"]) => AgentSettings["knowledge"],
    successMessage: string,
  ) => {
    if (!settings) return false;
    setSaving(true);
    const nextKnowledge = updater(settings.knowledge);
    const { assignmentCursor: _cursor, ...rest } = settings;
    void _cursor;
    const result = await saveSettings({ data: { ...rest, knowledge: nextKnowledge } });
    setSaving(false);
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
    toast.success(successMessage);
    return true;
  };

  // Real derived KPI metrics (zero invented data)
  const lowOrOutCount = useMemo(
    () => inventoryRows.filter((r) => r.health === "low" || r.health === "out").length,
    [inventoryRows],
  );
  const openOrdersCount = useMemo(
    () => orders.filter((o) => o.status !== "fulfilled" && o.status !== "cancelled").length,
    [orders],
  );
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === "pending").length,
    [orders],
  );
  const confirmedOrdersCount = useMemo(
    () => orders.filter((o) => o.status === "confirmed" || o.status === "preparing").length,
    [orders],
  );
  const paidOrdersCount = useMemo(
    () => orders.filter((o) => o.paymentStatus === "paid").length,
    [orders],
  );
  const customersWithOrdersCount = useMemo(
    () => unifiedCustomers.filter((c) => c.orderCount > 0).length,
    [unifiedCustomers],
  );
  const totalRevenueDisplay = useMemo(() => {
    let sum = 0;
    let prefix = currencyPrefix;
    let decimals = 0;
    let foundPrefix = false;
    for (const order of orders) {
      if (order.status === "cancelled") continue;
      const parsed = parsePriceValue(order.total);
      if (!parsed) continue;
      sum += parsed.amount;
      if (!foundPrefix && parsed.prefix) {
        prefix = parsed.prefix;
        foundPrefix = true;
      }
      if (parsed.decimals > decimals) decimals = parsed.decimals;
    }
    return formatMoney(sum, prefix, decimals);
  }, [orders, currencyPrefix]);

  const orderStatusCounts = useMemo(() => {
    const counts: Record<OrderStatus | "all", number> = {
      all: orders.length,
      pending: 0,
      confirmed: 0,
      preparing: 0,
      fulfilled: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  // Inventory sorted so low / out of stock SKUs surface first in the Overview watchlist
  const prioritizedInventory = useMemo(() => {
    const rank = { out: 0, low: 1, in_stock: 2, untracked: 3 } as const;
    return [...inventoryRows].sort((a, b) => rank[a.health] - rank[b.health]);
  }, [inventoryRows]);

  // Filtered views
  const term = search.trim().toLowerCase();
  const filteredProducts = useMemo(
    () =>
      productsWithIndex.filter(
        ({ item }) =>
          !term ||
          item.name.toLowerCase().includes(term) ||
          item.description.toLowerCase().includes(term) ||
          (item.sku ?? "").toLowerCase().includes(term) ||
          (item.category ?? "").toLowerCase().includes(term),
      ),
    [productsWithIndex, term],
  );

  const productCategories = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const { item } of productsWithIndex) {
      const trimmed = (item.category ?? "").trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!byKey.has(key)) byKey.set(key, trimmed);
    }
    return [...byKey.values()].sort((a, b) => a.localeCompare(b));
  }, [productsWithIndex]);

  const filteredServices = useMemo(
    () =>
      servicesWithIndex.filter(
        ({ item }) =>
          !term ||
          item.name.toLowerCase().includes(term) ||
          item.description.toLowerCase().includes(term) ||
          (item.category ?? "").toLowerCase().includes(term),
      ),
    [servicesWithIndex, term],
  );

  const inventorySummary = useMemo(() => {
    let totalUnits = 0;
    let inStock = 0;
    let low = 0;
    let out = 0;
    let untracked = 0;
    for (const row of inventoryRows) {
      if (row.numericStock !== null) totalUnits += row.numericStock;
      if (row.health === "in_stock") inStock += 1;
      else if (row.health === "low") low += 1;
      else if (row.health === "out") out += 1;
      else untracked += 1;
    }
    return { totalUnits, inStock, low, out, untracked };
  }, [inventoryRows]);

  const filteredInventory = useMemo(
    () =>
      inventoryRows.filter((row) => {
        if (inventoryFilter !== "all" && row.health !== inventoryFilter) return false;
        if (!term) return true;
        return (
          row.productName.toLowerCase().includes(term) ||
          (row.variantName ?? "").toLowerCase().includes(term) ||
          row.category.toLowerCase().includes(term)
        );
      }),
    [inventoryRows, inventoryFilter, term],
  );

  const hasActiveOrderFilters =
    orderFilter !== "all" || paymentFilter !== "all" || sourceFilter !== "all" || term.length > 0;

  const resetOrderFilters = () => {
    setOrderFilter("all");
    setPaymentFilter("all");
    setSourceFilter("all");
    setSearch("");
  };

  useEffect(() => {
    if (activeMenu !== "orders") return;
    const container = orderTabListRef.current;
    const tab = orderTabRefs.current[orderFilter];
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
  }, [orderFilter, activeMenu]);

  const filteredOrders = useMemo(
    () =>
      orders.filter((order) => {
        if (orderFilter !== "all" && order.status !== orderFilter) return false;
        if (paymentFilter !== "all" && order.paymentStatus !== paymentFilter) return false;
        if (sourceFilter !== "all" && order.source !== sourceFilter) return false;
        if (!term) return true;
        return (
          order.orderNumber.toLowerCase().includes(term) ||
          order.customerName.toLowerCase().includes(term) ||
          order.customerPhone.toLowerCase().includes(term) ||
          (order.deliveryAddress ?? "").toLowerCase().includes(term) ||
          (order.notes ?? "").toLowerCase().includes(term) ||
          order.items.some(
            (item) =>
              item.name.toLowerCase().includes(term) ||
              (item.variant ?? "").toLowerCase().includes(term),
          )
        );
      }),
    [orders, orderFilter, paymentFilter, sourceFilter, term],
  );

  const filteredCustomers = useMemo(
    () =>
      unifiedCustomers.filter(
        (c) =>
          !term ||
          c.name.toLowerCase().includes(term) ||
          c.phone.toLowerCase().includes(term) ||
          c.email.toLowerCase().includes(term) ||
          c.tags.some((t) => t.toLowerCase().includes(term)),
      ),
    [unifiedCustomers, term],
  );

  // Handlers
  const handleSaveProduct = async (product: BusinessProduct) => {
    const ok = await persistKnowledge(
      (prev) => {
        const cleaned = prev.productsStructured.filter(isPopulatedProduct);
        if (editingProduct) {
          const updated = prev.productsStructured.map((entry, idx) =>
            idx === editingProduct.index ? product : entry,
          );
          return { ...prev, productsStructured: updated.filter(isPopulatedProduct) };
        }
        return { ...prev, productsStructured: [product, ...cleaned] };
      },
      editingProduct ? "Product updated." : "Product created.",
    );
    if (ok) {
      setProductDialogOpen(false);
      setEditingProduct(null);
    }
  };

  const handleDeleteProduct = async (index: number) => {
    const removedImage = knowledge?.productsStructured[index]?.imageUrl;
    const ok = await persistKnowledge(
      (prev) => ({
        ...prev,
        productsStructured: prev.productsStructured.filter((_, idx) => idx !== index),
      }),
      "Product removed.",
    );
    if (ok && removedImage) {
      void evictBrowserImageCache(removedImage);
      void removeServiceImg({ data: { imageUrl: removedImage } });
    }
  };

  const handleSaveService = async (service: BusinessService) => {
    const ok = await persistKnowledge(
      (prev) => {
        const cleaned = prev.servicesStructured.filter(isPopulatedService);
        if (editingService) {
          const updated = prev.servicesStructured.map((entry, idx) =>
            idx === editingService.index ? service : entry,
          );
          return { ...prev, servicesStructured: updated.filter(isPopulatedService) };
        }
        return { ...prev, servicesStructured: [service, ...cleaned] };
      },
      editingService ? "Service updated." : "Service created.",
    );
    if (ok) {
      setServiceDialogOpen(false);
      setEditingService(null);
    }
  };

  const handleDeleteService = async (index: number) => {
    const removedImage = knowledge?.servicesStructured[index]?.imageUrl;
    const ok = await persistKnowledge(
      (prev) => ({
        ...prev,
        servicesStructured: prev.servicesStructured.filter((_, idx) => idx !== index),
      }),
      "Service removed.",
    );
    if (ok && removedImage) {
      void evictBrowserImageCache(removedImage);
      void removeServiceImg({ data: { imageUrl: removedImage } });
    }
  };

  const handleAdjustStock = async (
    productIndex: number,
    variantIndex: number | null,
    nextStock: string,
  ) => {
    await persistKnowledge(
      (prev) => ({
        ...prev,
        productsStructured: prev.productsStructured.map((prod, idx) => {
          if (idx !== productIndex) return prod;
          if (variantIndex === null) return { ...prod, stock: nextStock };
          return {
            ...prod,
            variants: prod.variants.map((v, vIdx) =>
              vIdx === variantIndex ? { ...v, stock: nextStock } : v,
            ),
          };
        }),
      }),
      "Stock updated.",
    );
  };

  const handleRecordStockBatch = async (updates: StockAdjustmentUpdate[]) => {
    if (updates.length === 0) return;
    const ok = await persistKnowledge(
      (prev) => {
        const nextProducts = prev.productsStructured.map((prod) => ({
          ...prod,
          variants: prod.variants.map((v) => ({ ...v })),
        }));
        for (const u of updates) {
          const target = nextProducts[u.productIndex];
          if (!target) continue;
          if (u.variantIndex === null) {
            target.stock = u.nextStock;
          } else if (target.variants[u.variantIndex]) {
            target.variants[u.variantIndex] = {
              ...target.variants[u.variantIndex],
              stock: u.nextStock,
            };
          }
        }
        return { ...prev, productsStructured: nextProducts };
      },
      updates.length > 1 ? `Recorded stock for ${updates.length} items.` : "Stock recorded.",
    );
    if (ok) {
      setStockDialogOpen(false);
      setStockDialogRowKey(null);
    }
  };

  const handleCreateOrder = async (
    payload: Parameters<typeof OrderDialog>[0]["onSubmit"] extends (p: infer T) => Promise<void>
      ? T
      : never,
  ) => {
    const ok = await persistKnowledge(
      (prev) =>
        createOrderInKnowledge(prev, {
          ...payload,
          source: "manual",
        }).knowledge,
      isServices ? "Booking created." : "Order created.",
    );
    if (ok) {
      setOrderDialogOpen(false);
      setPresetOrderCustomer(null);
    }
  };

  const handleOrderStatusChange = async (
    orderId: string,
    status: OrderStatus,
    paymentStatus?: PaymentStatus,
  ) => {
    await persistKnowledge(
      (prev) => updateOrderStatusInKnowledge(prev, orderId, status, paymentStatus),
      isServices ? "Booking updated." : "Order updated.",
    );
  };

  const handleDeleteOrder = async (orderId: string) => {
    const ok = await persistKnowledge(
      (prev) => ({
        ...prev,
        orders: (prev.orders ?? []).filter((o) => o.id !== orderId),
      }),
      isServices ? "Booking deleted." : "Order deleted.",
    );
    if (ok) {
      setConfirmDeleteOrderId(null);
      setDetailDrawerItem((prev) =>
        prev?.type === "order" && prev.orderId === orderId ? null : prev,
      );
    }
  };

  const handleSaveCustomer = async (customer: CommerceCustomer) => {
    const ok = await persistKnowledge(
      (prev) => ({
        ...prev,
        customers: upsertCustomerRecord(prev.customers ?? [], customer, customer.updatedAt)
          .customers,
      }),
      editingCustomer ? "Customer updated." : "Customer added.",
    );
    if (ok) {
      setCustomerDialogOpen(false);
      setEditingCustomer(null);
    }
  };

  const handleImportLegacyProducts = async () => {
    if (!knowledge?.products.trim()) return;
    const parsed = parseLegacyProductsText(knowledge.products);
    if (parsed.length === 0) return;
    await persistKnowledge(
      (prev) => ({
        ...prev,
        productsStructured: [...prev.productsStructured.filter(isPopulatedProduct), ...parsed],
      }),
      `Imported ${parsed.length} product${parsed.length === 1 ? "" : "s"} from Business profile.`,
    );
  };

  const handleImportLegacyServices = async () => {
    if (!knowledge?.services.trim()) return;
    const parsed = parseLegacyServicesText(knowledge.services);
    if (parsed.length === 0) return;
    const existingNames = new Set(
      knowledge.servicesStructured
        .filter(isPopulatedService)
        .map((s) => s.name.trim().toLowerCase()),
    );
    const fresh = parsed.filter((s) => !existingNames.has(s.name.trim().toLowerCase()));
    if (fresh.length === 0) {
      toast.info("All services from your Business profile notes are already imported.");
      return;
    }
    await persistKnowledge(
      (prev) => ({
        ...prev,
        servicesStructured: [...prev.servicesStructured.filter(isPopulatedService), ...fresh],
      }),
      `Imported ${fresh.length} service${fresh.length === 1 ? "" : "s"} from Business profile.`,
    );
  };

  const handleDismissServiceNotes = () => {
    const raw = knowledge?.services.trim() ?? "";
    setDismissedServiceNotes(raw);
    try {
      window.localStorage.setItem(DISMISSED_SERVICE_NOTES_KEY, raw);
    } catch {
      // Ignore storage errors
    }
  };

  const primaryAction = () => {
    if (activeMenu === "inventory") {
      setStockDialogRowKey(null);
      setStockDialogOpen(true);
      return;
    }
    if (activeMenu === "orders" || activeMenu === "revenue") {
      setPresetOrderCustomer(null);
      setOrderDialogOpen(true);
      return;
    }
    if (activeMenu === "customers") {
      setEditingCustomer(null);
      setCustomerDialogOpen(true);
      return;
    }
    if (isServices) {
      setEditingService(null);
      setServiceDialogOpen(true);
      return;
    }
    setEditingProduct(null);
    setProductDialogOpen(true);
  };

  const primaryActionLabel =
    activeMenu === "inventory"
      ? "Record stock"
      : activeMenu === "orders" || activeMenu === "revenue"
        ? `New ${orderSingular}`
        : activeMenu === "customers"
          ? "Add customer"
          : isServices
            ? "Add service"
            : "Add product";

  const menuCount = (id: CommerceMenu): number | null => {
    if (id === "products") return productsWithIndex.length;
    if (id === "services") return servicesWithIndex.length;
    if (id === "inventory") return inventoryRows.length;
    if (id === "orders") return orders.length;
    if (id === "customers") return unifiedCustomers.length;
    return null;
  };

  const activeLabel = sidebarMenus.find((m) => m.id === activeMenu)?.label ?? "Overview";
  const storeTitle = knowledge?.businessName?.trim() || (isServices ? "Services" : "Store");
  const categorySubtitle = knowledge?.category?.trim()
    ? `${knowledge.category.trim()} · ${isServices ? "Services" : "Goods"}`
    : isServices
      ? "Services & bookings"
      : "Products & orders";

  const searchPlaceholder =
    activeMenu === "orders"
      ? `Search ${orderPlural}…`
      : activeMenu === "products"
        ? "Search products…"
        : activeMenu === "services"
          ? "Search services…"
          : activeMenu === "inventory"
            ? "Search stock items…"
            : "Search customers…";

  return (
    <div className="flex h-dvh w-full flex-col overflow-x-clip bg-background md:flex-row">
      {/* Mobile Header + Drawer */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-sidebar px-2.5 md:hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          <Link
            to="/inbox"
            aria-label="Back to Relay Inbox"
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
          </Link>
          <div className="flex min-w-0 items-center gap-1 text-xs">
            <span className="truncate font-medium text-foreground">{storeTitle}</span>
            <span className="text-muted-foreground">/</span>
            <span className="truncate text-muted-foreground">{activeLabel}</span>
          </div>
        </div>
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open commerce menu"
              className="size-7 shrink-0 rounded-md"
            >
              <Menu className="size-4" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="sidebar-scroll flex w-[min(82vw,17.5rem)] flex-col overflow-y-auto bg-sidebar px-3 pb-4"
          >
            <SheetHeader className="border-b border-sidebar-border pb-3 text-left">
              <SheetTitle className="flex items-center gap-2 text-sm font-semibold">
                <span className="inline-flex size-6 items-center justify-center rounded-md bg-foreground text-background">
                  {isServices ? <Briefcase className="size-3.5" /> : <Store className="size-3.5" />}
                </span>
                <span className="truncate">{storeTitle}</span>
              </SheetTitle>
              <SheetDescription className="text-xs">{categorySubtitle}</SheetDescription>
            </SheetHeader>

            <div className="mt-3">
              <SheetClose asChild>
                <Link
                  to="/inbox"
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" /> Back to Inbox
                </Link>
              </SheetClose>
            </div>

            <nav
              className="mt-4 flex flex-1 flex-col gap-0.5"
              aria-label="Commerce mobile navigation"
            >
              {sidebarMenus.map((item) => {
                const Icon = item.icon;
                const count = menuCount(item.id);
                const isActive = activeMenu === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMenu(item.id);
                      setSearch("");
                      setMobileMenuOpen(false);
                    }}
                    className={cn(
                      NAV_ITEM_CLASS,
                      isActive
                        ? "bg-muted font-medium text-foreground"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {count !== null && (
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="mt-4 border-t border-sidebar-border pt-3">
              <p className="truncate px-2 text-xs text-muted-foreground" title={user.email}>
                {user.email}
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-1.5 h-8 w-full justify-start rounded-md px-2 text-xs"
                onClick={signOut}
              >
                <LogOut className="size-3.5" /> Sign out
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </header>

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 md:flex",
          collapsed ? "w-14" : "w-56",
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center border-b border-sidebar-border px-3",
            collapsed ? "justify-center" : "justify-between gap-2",
          )}
        >
          <div className={cn("flex min-w-0 items-center gap-2", collapsed ? "hidden" : "")}>
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-foreground text-background">
              {isServices ? <Briefcase className="size-3.5" /> : <Store className="size-3.5" />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold leading-tight text-foreground">
                {storeTitle}
              </p>
              <p className="truncate text-[11px] leading-tight text-muted-foreground">
                {categorySubtitle}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="size-7 shrink-0 rounded-md text-muted-foreground hover:text-foreground"
            onClick={() => setCollapsed((v) => !v)}
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        <div className="px-2.5 pt-3">
          <Link
            to="/inbox"
            title="Back to Relay Inbox"
            className={cn(
              "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground",
              collapsed ? "justify-center px-0" : "",
            )}
          >
            <ArrowLeft className="size-3.5 shrink-0" />
            <span className={collapsed ? "hidden" : ""}>Back to Inbox</span>
          </Link>
        </div>

        <nav
          className={cn(
            "mt-3 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-2.5 pb-2",
            !collapsed && "sidebar-scroll",
          )}
          aria-label="Commerce navigation"
        >
          {sidebarMenus.map((item) => {
            const Icon = item.icon;
            const count = menuCount(item.id);
            const isActive = activeMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  setMenu(item.id);
                  setSearch("");
                }}
                className={cn(
                  NAV_ITEM_CLASS,
                  collapsed ? "justify-center px-0" : "",
                  isActive
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon className="size-4 shrink-0" />
                  <span className={collapsed ? "hidden" : "truncate"}>{item.label}</span>
                </span>
                {!collapsed && count !== null && (
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className={cn("mt-auto border-t border-sidebar-border p-2.5", collapsed && "hidden")}>
          <p className="truncate px-2.5 text-[11px] text-muted-foreground" title={user.email}>
            {user.email}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 h-8 w-full justify-start rounded-md px-2.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={signOut}
          >
            <LogOut className="size-3.5" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 backdrop-blur-sm sm:h-14 sm:gap-4 sm:px-6">
          <div className="hidden min-w-0 items-center gap-2 text-sm md:flex">
            <span className="truncate text-muted-foreground">{storeTitle}</span>
            <span className="text-muted-foreground/60">/</span>
            <h1 className="truncate font-semibold text-foreground">{activeLabel}</h1>
          </div>
          <h1 className="truncate text-xs font-semibold text-foreground sm:text-sm md:hidden">
            {activeLabel}
          </h1>

          {activeMenu === "profile" ? (
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {profileEditing ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 shrink-0 whitespace-nowrap rounded-md px-2 text-[11px] font-medium sm:h-8 sm:px-3 sm:text-xs"
                    disabled={profileStatus.saving}
                    onClick={() => profileActionRef.current?.cancel()}
                  >
                    <X className="size-3 sm:size-3.5" />
                    <span>Cancel</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 shrink-0 whitespace-nowrap rounded-md px-2.5 text-[11px] font-medium sm:h-8 sm:px-3 sm:text-xs"
                    disabled={!profileStatus.dirty || profileStatus.saving}
                    onClick={() => profileActionRef.current?.save()}
                  >
                    {profileStatus.saving && (
                      <Loader2 className="size-3 animate-spin sm:size-3.5" />
                    )}
                    <span className="hidden sm:inline">Save changes</span>
                    <span className="sm:hidden">Save</span>
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="h-7 shrink-0 whitespace-nowrap rounded-md px-2.5 text-[11px] font-medium sm:h-8 sm:px-3 sm:text-xs"
                  disabled={!settings}
                  onClick={() => setProfileEditing(true)}
                >
                  <span className="hidden sm:inline">Edit profile</span>
                  <span className="sm:hidden">Edit</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {activeMenu !== "orders" &&
                activeMenu !== "revenue" &&
                activeMenu !== "inventory" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 shrink-0 whitespace-nowrap rounded-md px-2 text-[11px] font-medium sm:h-8 sm:px-3 sm:text-xs"
                    onClick={() => {
                      setPresetOrderCustomer(null);
                      setOrderDialogOpen(true);
                    }}
                  >
                    <ShoppingBag className="size-3 sm:size-3.5" />
                    <span className="hidden sm:inline">New {orderSingular}</span>
                    <span className="sm:hidden">New</span>
                  </Button>
                )}
              <Button
                type="button"
                size="sm"
                className="h-7 shrink-0 whitespace-nowrap rounded-md px-2 text-[11px] font-medium sm:h-8 sm:px-3 sm:text-xs"
                onClick={primaryAction}
              >
                <Plus className="size-3 sm:size-3.5" />
                <span className="hidden sm:inline">{primaryActionLabel}</span>
                <span className="sm:hidden">
                  {activeMenu === "inventory"
                    ? "Record"
                    : activeMenu === "orders" || activeMenu === "revenue"
                      ? `New ${orderSingular}`
                      : activeMenu === "customers"
                        ? "Customer"
                        : isServices
                          ? "Service"
                          : "Product"}
                </span>
              </Button>
            </div>
          )}
        </header>

        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
          <div className="mx-auto w-full min-w-0 max-w-[1320px] px-3 py-3.5 sm:px-6 sm:py-6">
            {/* Loading skeleton */}
            {settingsQuery.isLoading && (
              <div className="space-y-3 sm:space-y-5">
                <div className="h-16 animate-pulse rounded-lg border border-border bg-secondary/40 sm:h-20" />
                <div className="grid gap-3 sm:gap-5 lg:grid-cols-[1.55fr_1fr]">
                  <div className="h-48 animate-pulse rounded-lg border border-border bg-secondary/40 sm:h-72" />
                  <div className="h-48 animate-pulse rounded-lg border border-border bg-secondary/40 sm:h-72" />
                </div>
              </div>
            )}

            {/* OVERVIEW */}
            {!settingsQuery.isLoading &&
              activeMenu === "overview" &&
              (orders.length === 0 ? (
                <div className="rounded-lg border border-border bg-card px-4 py-12 text-center sm:px-6 sm:py-20">
                  <div className="mx-auto flex size-10 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground sm:size-11">
                    <ShoppingBag className="size-4 sm:size-5" />
                  </div>
                  <h2 className="mt-3 text-sm font-semibold text-foreground sm:text-base">
                    No {orderPlural} yet
                  </h2>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground sm:text-sm">
                    {isServices
                      ? "Once your first booking comes in from WhatsApp or manually, your revenue, trends, and status breakdown will appear here."
                      : "Once your first order comes in from WhatsApp or manually, your revenue, trends, and stock alerts will appear here."}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    <Button
                      size="sm"
                      className="h-8 rounded-md px-3.5 text-xs"
                      onClick={() => {
                        setPresetOrderCustomer(null);
                        setOrderDialogOpen(true);
                      }}
                    >
                      <Plus className="size-3.5" /> New {orderSingular}
                    </Button>
                    {offeringMode === "products" && productsWithIndex.length === 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-md px-3.5 text-xs"
                        onClick={() => {
                          setEditingProduct(null);
                          setProductDialogOpen(true);
                        }}
                      >
                        <Plus className="size-3.5" /> Add product
                      </Button>
                    )}
                    {offeringMode === "services" && servicesWithIndex.length === 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-md px-3.5 text-xs"
                        onClick={() => {
                          setEditingService(null);
                          setServiceDialogOpen(true);
                        }}
                      >
                        <Plus className="size-3.5" /> Add service
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 sm:space-y-5">
                  {/* Flat hairline-divided KPI bar */}
                  <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => setMenu("orders")}
                      className="min-w-0 cursor-pointer bg-card px-2.5 py-2 text-left transition-colors hover:bg-muted/40 sm:px-3.5 sm:py-3"
                    >
                      <p className="truncate text-[10px] font-medium leading-tight text-muted-foreground sm:text-xs">
                        {isServices ? "Booking value" : "Order revenue"}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[15px] font-semibold leading-tight tracking-tight tabular-nums text-foreground sm:mt-1 sm:text-xl">
                        {totalRevenueDisplay}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] leading-tight text-muted-foreground tabular-nums sm:text-[11px]">
                        {paidOrdersCount} paid
                        <span className="hidden sm:inline"> · excl. cancelled</span>
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMenu("orders")}
                      className="min-w-0 cursor-pointer bg-card px-2.5 py-2 text-left transition-colors hover:bg-muted/40 sm:px-3.5 sm:py-3"
                    >
                      <p className="truncate text-[10px] font-medium leading-tight text-muted-foreground sm:text-xs">
                        {isServices ? "Open bookings" : "Open orders"}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[15px] font-semibold leading-tight tracking-tight tabular-nums text-foreground sm:mt-1 sm:text-xl">
                        {openOrdersCount}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] leading-tight text-muted-foreground tabular-nums sm:text-[11px]">
                        {pendingOrdersCount} pending · {orders.length} total
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMenu("customers")}
                      className="min-w-0 cursor-pointer bg-card px-2.5 py-2 text-left transition-colors hover:bg-muted/40 sm:px-3.5 sm:py-3"
                    >
                      <p className="truncate text-[10px] font-medium leading-tight text-muted-foreground sm:text-xs">
                        Customers
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[15px] font-semibold leading-tight tracking-tight tabular-nums text-foreground sm:mt-1 sm:text-xl">
                        {unifiedCustomers.length}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] leading-tight text-muted-foreground tabular-nums sm:text-[11px]">
                        {customersWithOrdersCount} with {orderPlural}
                      </p>
                    </button>

                    {offeringMode === "products" ? (
                      <button
                        type="button"
                        onClick={() => setMenu("inventory")}
                        className="min-w-0 cursor-pointer bg-card px-2.5 py-2 text-left transition-colors hover:bg-muted/40 sm:px-3.5 sm:py-3"
                      >
                        <p className="truncate text-[10px] font-medium leading-tight text-muted-foreground sm:text-xs">
                          Low stock
                        </p>
                        <p
                          className={cn(
                            "mt-0.5 truncate font-mono text-[15px] font-semibold leading-tight tracking-tight tabular-nums sm:mt-1 sm:text-xl",
                            lowOrOutCount > 0
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-foreground",
                          )}
                        >
                          {lowOrOutCount}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] leading-tight text-muted-foreground tabular-nums sm:text-[11px]">
                          {productsWithIndex.length} items · {inventoryRows.length} SKUs
                        </p>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMenu("services")}
                        className="min-w-0 cursor-pointer bg-card px-2.5 py-2 text-left transition-colors hover:bg-muted/40 sm:px-3.5 sm:py-3"
                      >
                        <p className="truncate text-[10px] font-medium leading-tight text-muted-foreground sm:text-xs">
                          Services
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[15px] font-semibold leading-tight tracking-tight tabular-nums text-foreground sm:mt-1 sm:text-xl">
                          {servicesWithIndex.length}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] leading-tight text-muted-foreground sm:text-[11px]">
                          Active in catalog
                        </p>
                      </button>
                    )}
                  </div>

                  {/* Real 14-day Volume Chart + Status Breakdown */}
                  <OverviewAnalytics
                    orders={orders}
                    offeringMode={offeringMode}
                    onCreateOrder={() => {
                      setPresetOrderCustomer(null);
                      setOrderDialogOpen(true);
                    }}
                    onFilterStatus={(status) => {
                      setOrderFilter(status);
                      setMenu("orders");
                    }}
                  />

                  {/* Recent Orders/Bookings Table + Right Rail */}
                  <div className="grid min-w-0 gap-3 sm:gap-5 lg:grid-cols-[1.55fr_1fr]">
                    <section className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
                      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4 sm:py-3">
                        <h2 className="text-xs font-semibold text-foreground sm:text-sm">
                          Recent {orderPlural}
                        </h2>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 rounded-md px-1.5 text-[11px] text-muted-foreground hover:text-foreground sm:h-7 sm:px-2 sm:text-xs"
                          onClick={() => {
                            resetOrderFilters();
                            setMenu("orders");
                          }}
                        >
                          View all <ArrowUpRight className="size-3 sm:size-3.5" />
                        </Button>
                      </div>
                      {orders.length === 0 ? (
                        <div className="px-3 py-7 text-center sm:px-4 sm:py-12">
                          <p className="text-xs font-medium text-foreground sm:text-sm">
                            No {orderPlural} recorded yet
                          </p>
                          <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                            Create one manually or let your AI agent record {orderPlural} in
                            WhatsApp.
                          </p>
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-3 h-7 rounded-md px-2.5 text-[11px] sm:mt-4 sm:h-8 sm:px-3 sm:text-xs"
                            onClick={() => setOrderDialogOpen(true)}
                          >
                            <Plus className="size-3 sm:size-3.5" /> New {orderSingular}
                          </Button>
                        </div>
                      ) : (
                        <>
                          {/* Mobile compact cards */}
                          <div className="divide-y divide-border sm:hidden">
                            {orders.slice(0, 6).map((order) => (
                              <button
                                key={order.id}
                                type="button"
                                onClick={() =>
                                  setDetailDrawerItem({ type: "order", orderId: order.id })
                                }
                                className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-muted/35"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono text-[11px] font-semibold tabular-nums text-foreground">
                                      {order.orderNumber}
                                    </span>
                                    <span
                                      className={cn(
                                        "rounded border px-1.5 py-0.5 text-[9.5px] font-medium capitalize leading-none",
                                        ORDER_STATUS_CLASS[order.status],
                                      )}
                                    >
                                      {order.status}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 truncate text-xs font-medium text-foreground">
                                    {order.customerName}
                                  </p>
                                  <p className="truncate text-[10.5px] text-muted-foreground">
                                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  <p className="font-mono text-xs font-semibold tabular-nums text-foreground">
                                    {order.total}
                                  </p>
                                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                                    {new Date(order.createdAt).toLocaleDateString()}
                                  </p>
                                </div>
                              </button>
                            ))}
                          </div>

                          {/* Desktop table */}
                          <div className="hidden overflow-x-auto sm:block">
                            <table className="w-full text-left text-[13px]">
                              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                  <th className="px-4 py-2.5 font-medium">
                                    {isServices ? "Booking" : "Order"}
                                  </th>
                                  <th className="px-4 py-2.5 font-medium">Customer</th>
                                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                                  <th className="px-4 py-2.5 font-medium">Status</th>
                                  <th className="px-4 py-2.5 text-right font-medium">Details</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {orders.slice(0, 6).map((order) => (
                                  <tr key={order.id} className="hover:bg-muted/35">
                                    <td className="whitespace-nowrap px-4 py-2.5">
                                      <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                                        {order.orderNumber}
                                      </span>
                                      <span className="block text-[11px] text-muted-foreground">
                                        {new Date(order.createdAt).toLocaleDateString()}
                                      </span>
                                    </td>
                                    <td className="max-w-[12rem] px-4 py-2.5">
                                      <p className="truncate font-medium text-foreground">
                                        {order.customerName}
                                      </p>
                                      <p className="truncate text-[11px] text-muted-foreground">
                                        {order.items
                                          .map((i) => `${i.quantity}× ${i.name}`)
                                          .join(", ")}
                                      </p>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs font-medium tabular-nums text-foreground">
                                      {order.total}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5">
                                      <span
                                        className={cn(
                                          "inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize",
                                          ORDER_STATUS_CLASS[order.status],
                                        )}
                                      >
                                        {order.status}
                                      </span>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="size-7 rounded-md text-muted-foreground hover:text-foreground"
                                        aria-label={`View ${orderSingular} ${order.orderNumber} details`}
                                        title={`View ${orderSingular} details`}
                                        onClick={() =>
                                          setDetailDrawerItem({ type: "order", orderId: order.id })
                                        }
                                      >
                                        <Eye className="size-3.5" />
                                      </Button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </section>

                    {/* Right Rail: Stock Watch (Products) or Services List (Services) */}
                    {offeringMode === "products" ? (
                      <section className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
                        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4 sm:py-3">
                          <h2 className="text-xs font-semibold text-foreground sm:text-sm">
                            Stock watchlist
                          </h2>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 rounded-md px-1.5 text-[11px] text-muted-foreground hover:text-foreground sm:h-7 sm:px-2 sm:text-xs"
                            onClick={() => setMenu("inventory")}
                          >
                            Manage <ArrowUpRight className="size-3 sm:size-3.5" />
                          </Button>
                        </div>
                        {prioritizedInventory.length === 0 ? (
                          <div className="px-3 py-7 text-center sm:px-4 sm:py-12">
                            <p className="text-xs font-medium text-foreground sm:text-sm">
                              No SKUs tracked yet
                            </p>
                            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                              Add products to track quantities and get low-stock warnings.
                            </p>
                            <Button
                              size="sm"
                              variant="outline"
                              className="mt-3 h-7 rounded-md px-2.5 text-[11px] sm:mt-4 sm:h-8 sm:px-3 sm:text-xs"
                              onClick={() => {
                                setEditingProduct(null);
                                setProductDialogOpen(true);
                              }}
                            >
                              <Plus className="size-3 sm:size-3.5" /> Add product
                            </Button>
                          </div>
                        ) : (
                          <div className="divide-y divide-border">
                            {prioritizedInventory.slice(0, 6).map((row) => {
                              const count = parseStockCount(row.stock);
                              return (
                                <div
                                  key={row.rowKey}
                                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs sm:gap-3 sm:px-4 sm:py-2.5 sm:text-[13px]"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-foreground">
                                      {row.productName}
                                      {row.variantName ? ` — ${row.variantName}` : ""}
                                    </p>
                                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground sm:gap-1.5 sm:text-[11px]">
                                      <span
                                        className={cn(
                                          "size-1.5 shrink-0 rounded-full",
                                          STOCK_BADGE[row.health].dot,
                                        )}
                                        aria-hidden="true"
                                      />
                                      <span className={STOCK_BADGE[row.health].className}>
                                        {STOCK_BADGE[row.health].label}
                                      </span>
                                      <span>·</span>
                                      <span className="font-mono tabular-nums">{row.price}</span>
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      className="size-5.5 rounded-md sm:size-6"
                                      disabled={saving || count === null || count <= 0}
                                      aria-label={`Decrease ${row.productName} stock`}
                                      onClick={() =>
                                        void handleAdjustStock(
                                          row.productIndex,
                                          row.variantIndex,
                                          String(Math.max(0, (count ?? 0) - 1)),
                                        )
                                      }
                                    >
                                      <Minus className="size-2.5 sm:size-3" />
                                    </Button>
                                    <span className="min-w-7 text-center font-mono text-[11px] font-medium tabular-nums text-foreground sm:min-w-9 sm:text-xs">
                                      {row.stock}
                                    </span>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      className="size-5.5 rounded-md sm:size-6"
                                      disabled={saving}
                                      aria-label={`Increase ${row.productName} stock`}
                                      onClick={() =>
                                        void handleAdjustStock(
                                          row.productIndex,
                                          row.variantIndex,
                                          String((count ?? 0) + 1),
                                        )
                                      }
                                    >
                                      <Plus className="size-2.5 sm:size-3" />
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    ) : (
                      <section className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
                        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4 sm:py-3">
                          <h2 className="text-xs font-semibold text-foreground sm:text-sm">
                            Service catalog
                          </h2>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 rounded-md px-1.5 text-[11px] text-muted-foreground hover:text-foreground sm:h-7 sm:px-2 sm:text-xs"
                            onClick={() => setMenu("services")}
                          >
                            Manage <ArrowUpRight className="size-3 sm:size-3.5" />
                          </Button>
                        </div>
                        {servicesWithIndex.length === 0 ? (
                          <div className="px-3 py-7 text-center sm:px-4 sm:py-12">
                            <p className="text-xs font-medium text-foreground sm:text-sm">
                              No services added yet
                            </p>
                            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                              Add services with prices and durations so customers can book them.
                            </p>
                            <Button
                              size="sm"
                              variant="outline"
                              className="mt-3 h-7 rounded-md px-2.5 text-[11px] sm:mt-4 sm:h-8 sm:px-3 sm:text-xs"
                              onClick={() => {
                                setEditingService(null);
                                setServiceDialogOpen(true);
                              }}
                            >
                              <Plus className="size-3 sm:size-3.5" /> Add service
                            </Button>
                          </div>
                        ) : (
                          <div className="divide-y divide-border">
                            {servicesWithIndex.slice(0, 6).map(({ item, index }) => (
                              <button
                                key={item.id ?? index}
                                type="button"
                                onClick={() =>
                                  setDetailDrawerItem({ type: "service", service: item, index })
                                }
                                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/35 sm:gap-3 sm:px-4 sm:py-2.5 sm:text-[13px]"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  {item.imageUrl && (
                                    <img
                                      src={item.imageUrl}
                                      alt={item.name}
                                      loading="lazy"
                                      decoding="async"
                                      className="size-8 shrink-0 rounded-md border border-border object-cover"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-foreground">
                                      {item.name}
                                    </p>
                                    <p className="text-[10px] text-muted-foreground sm:text-[11px]">
                                      {item.duration || item.category || "Standard"}
                                    </p>
                                  </div>
                                </div>
                                <span className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-foreground sm:text-xs">
                                  {item.price || "—"}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                </div>
              ))}

            {/* Shared Toolbar for Table Tabs */}
            {!settingsQuery.isLoading &&
              activeMenu !== "overview" &&
              activeMenu !== "orders" &&
              activeMenu !== "revenue" &&
              activeMenu !== "inventory" &&
              activeMenu !== "profile" && (
                <div className="mb-3 flex flex-col gap-2 sm:mb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <p className="text-[11px] tabular-nums text-muted-foreground sm:text-xs">
                    {activeMenu === "products" &&
                      `${filteredProducts.length} of ${productsWithIndex.length} products`}
                    {activeMenu === "services" &&
                      `${filteredServices.length} of ${servicesWithIndex.length} services`}
                    {activeMenu === "customers" &&
                      `${filteredCustomers.length} of ${unifiedCustomers.length} customers`}
                  </p>

                  <div className="relative w-full sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={searchPlaceholder}
                      className="h-7.5 rounded-md pl-8 text-[11px] sm:h-8 sm:text-xs"
                    />
                  </div>
                </div>
              )}

            {/* PRODUCTS */}
            {!settingsQuery.isLoading && activeMenu === "products" && (
              <div className="space-y-3 sm:space-y-4">
                {knowledge?.products.trim() && (
                  <div className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-muted/30 p-2.5 sm:flex-row sm:items-center sm:gap-3 sm:p-3.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-foreground sm:text-xs">
                        Product notes found in Business profile
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground sm:text-xs">
                        {knowledge.products}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 shrink-0 self-start rounded-md px-2.5 text-[11px] sm:h-8 sm:self-auto sm:px-3 sm:text-xs"
                      disabled={saving}
                      onClick={() => void handleImportLegacyProducts()}
                    >
                      <Download className="size-3 sm:size-3.5" /> Import
                    </Button>
                  </div>
                )}

                {filteredProducts.length === 0 ? (
                  <div className="rounded-lg border border-border bg-card px-4 py-8 text-center sm:px-6 sm:py-14">
                    <p className="text-xs font-medium text-foreground sm:text-sm">
                      {term ? "No matching products" : "No products added yet"}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                      Products added here or in Business profile stay in sync.
                    </p>
                    <div className="mt-3 flex justify-center gap-2 sm:mt-4">
                      <Button
                        size="sm"
                        className="h-7 rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
                        onClick={() => {
                          setEditingProduct(null);
                          setProductDialogOpen(true);
                        }}
                      >
                        <Plus className="size-3 sm:size-3.5" /> Add product
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {/* Mobile compact cards */}
                    <div className="divide-y divide-border sm:hidden">
                      {filteredProducts.map(({ item, index }) => {
                        const health = stockHealth(item.stock);
                        return (
                          <div key={item.id ?? index} className="space-y-1.5 p-2.5">
                            <div className="flex items-center justify-between gap-2.5">
                              <div className="flex min-w-0 items-center gap-2.5">
                                {item.imageUrl ? (
                                  <img
                                    src={item.imageUrl}
                                    alt={item.name}
                                    loading="lazy"
                                    decoding="async"
                                    className="size-10 shrink-0 rounded-md border border-border bg-muted object-cover"
                                  />
                                ) : (
                                  <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
                                    <Package className="size-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-foreground">
                                    {item.name}
                                  </p>
                                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] text-muted-foreground">
                                    {item.category && <span>{item.category}</span>}
                                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                      <span
                                        className={cn(
                                          "size-1.5 rounded-full",
                                          STOCK_BADGE[health].dot,
                                        )}
                                      />
                                      <span className={STOCK_BADGE[health].className}>
                                        {item.stock || "Untracked"}
                                      </span>
                                    </span>
                                  </p>
                                </div>
                              </div>
                              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                                {item.price || "—"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[10px] capitalize text-muted-foreground">
                                {item.status ?? "active"}
                              </span>
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-6 rounded-md px-2 text-[10.5px]"
                                  onClick={() =>
                                    setDetailDrawerItem({
                                      type: "product",
                                      product: item,
                                      index,
                                    })
                                  }
                                >
                                  Details
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-6 rounded-md"
                                  aria-label={`Delete ${item.name}`}
                                  onClick={() => void handleDeleteProduct(index)}
                                >
                                  <Trash2 className="size-3" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Product</th>
                            <th className="px-4 py-2.5 font-medium">Category</th>
                            <th className="px-4 py-2.5 text-right font-medium">Price</th>
                            <th className="px-4 py-2.5 font-medium">Stock</th>
                            <th className="px-4 py-2.5 font-medium">Status</th>
                            <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {filteredProducts.map(({ item, index }) => {
                            const health = stockHealth(item.stock);
                            return (
                              <tr key={item.id ?? index} className="hover:bg-muted/30">
                                <td className="px-4 py-2.5 align-middle">
                                  <div className="flex items-center gap-2.5">
                                    {item.imageUrl ? (
                                      <img
                                        src={item.imageUrl}
                                        alt={item.name}
                                        loading="lazy"
                                        decoding="async"
                                        className="size-9 shrink-0 rounded-md border border-border bg-muted object-cover"
                                      />
                                    ) : (
                                      <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
                                        <Package className="size-4" />
                                      </div>
                                    )}
                                    <p className="font-medium text-foreground">{item.name}</p>
                                  </div>
                                </td>
                                <td className="px-4 py-2.5 align-middle text-xs text-muted-foreground">
                                  {item.category || "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-right align-middle font-mono text-xs font-medium tabular-nums text-foreground">
                                  {item.price || "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5 align-middle text-xs">
                                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                                    <span
                                      className={cn(
                                        "size-1.5 rounded-full",
                                        STOCK_BADGE[health].dot,
                                      )}
                                    />
                                    <span className={STOCK_BADGE[health].className}>
                                      {item.stock || "Untracked"}
                                    </span>
                                  </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5 align-middle text-xs capitalize text-muted-foreground">
                                  {item.status ?? "active"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-right align-middle">
                                  <div className="inline-flex items-center gap-1">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      className="h-7 rounded-md px-2.5 text-xs"
                                      onClick={() =>
                                        setDetailDrawerItem({
                                          type: "product",
                                          product: item,
                                          index,
                                        })
                                      }
                                    >
                                      View details
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="size-7 rounded-md"
                                      aria-label={`Delete ${item.name}`}
                                      onClick={() => void handleDeleteProduct(index)}
                                    >
                                      <Trash2 className="size-3.5" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SERVICES */}
            {!settingsQuery.isLoading && activeMenu === "services" && (
              <div className="space-y-3 sm:space-y-4">
                {knowledge?.services.trim() &&
                  knowledge.services.trim() !== dismissedServiceNotes && (
                    <div className="flex items-center justify-between gap-2.5 rounded-lg border border-border bg-muted/25 px-3 py-2 sm:gap-3 sm:px-3.5 sm:py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-medium text-foreground sm:text-xs">
                          Service notes found in Business profile
                        </p>
                        <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground sm:text-xs">
                          {knowledge.services}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
                          disabled={saving}
                          onClick={() => void handleImportLegacyServices()}
                        >
                          <Download className="size-3 sm:size-3.5" /> Import
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="size-7 rounded-md text-muted-foreground hover:text-foreground sm:size-8"
                          aria-label="Dismiss service notes banner"
                          title="Dismiss"
                          onClick={handleDismissServiceNotes}
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                {filteredServices.length === 0 ? (
                  <div className="rounded-lg border border-border bg-card px-4 py-8 text-center sm:px-6 sm:py-14">
                    <p className="text-xs font-medium text-foreground sm:text-sm">
                      {term ? "No matching services" : "No services added yet"}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                      Services added here or in Business profile stay in sync.
                    </p>
                    <div className="mt-3 flex justify-center gap-2 sm:mt-4">
                      <Button
                        size="sm"
                        className="h-7 rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
                        onClick={() => {
                          setEditingService(null);
                          setServiceDialogOpen(true);
                        }}
                      >
                        <Plus className="size-3 sm:size-3.5" /> Add service
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {/* Mobile compact cards */}
                    <div className="divide-y divide-border sm:hidden">
                      {filteredServices.map(({ item, index }) => (
                        <div key={item.id ?? index} className="space-y-1.5 p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              {item.imageUrl && (
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  loading="lazy"
                                  decoding="async"
                                  className="size-9 shrink-0 rounded-md border border-border object-cover"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium text-foreground">
                                  {item.name}
                                </p>
                                <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                                  {[item.duration, item.category].filter(Boolean).join(" · ") ||
                                    "Standard"}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                              {item.price || "—"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[10px] capitalize text-muted-foreground">
                              {item.status ?? "active"}
                            </span>
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-6 rounded-md px-2 text-[10.5px]"
                                onClick={() =>
                                  setDetailDrawerItem({
                                    type: "service",
                                    service: item,
                                    index,
                                  })
                                }
                              >
                                Details
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-6 rounded-md px-2 text-[10.5px]"
                                aria-label={`Edit ${item.name}`}
                                onClick={() => {
                                  setEditingService({ item, index });
                                  setServiceDialogOpen(true);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-6 rounded-md"
                                aria-label={`Delete ${item.name}`}
                                onClick={() => void handleDeleteService(index)}
                              >
                                <Trash2 className="size-3" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Service</th>
                            <th className="px-4 py-2.5 font-medium">Duration / Category</th>
                            <th className="px-4 py-2.5 text-right font-medium">Price</th>
                            <th className="px-4 py-2.5 font-medium">Status</th>
                            <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {filteredServices.map(({ item, index }) => (
                            <tr key={item.id ?? index} className="hover:bg-muted/30">
                              <td className="px-4 py-2.5 align-top">
                                <div className="flex items-start gap-2.5">
                                  {item.imageUrl && (
                                    <img
                                      src={item.imageUrl}
                                      alt={item.name}
                                      loading="lazy"
                                      decoding="async"
                                      className="size-9 shrink-0 rounded-md border border-border object-cover"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-medium text-foreground">{item.name}</p>
                                    {item.description && (
                                      <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-muted-foreground">
                                        {item.description}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 align-top text-xs text-muted-foreground">
                                <span>{item.duration || "—"}</span>
                                {item.category && <span className="block">{item.category}</span>}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right align-top font-mono text-xs tabular-nums text-foreground">
                                {item.price || "—"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 align-top text-xs capitalize text-muted-foreground">
                                {item.status ?? "active"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right align-top">
                                <div className="inline-flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 rounded-md px-2.5 text-xs"
                                    onClick={() =>
                                      setDetailDrawerItem({
                                        type: "service",
                                        service: item,
                                        index,
                                      })
                                    }
                                  >
                                    View details
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 rounded-md px-2.5 text-xs"
                                    aria-label={`Edit ${item.name}`}
                                    onClick={() => {
                                      setEditingService({ item, index });
                                      setServiceDialogOpen(true);
                                    }}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-7 rounded-md"
                                    aria-label={`Delete ${item.name}`}
                                    onClick={() => void handleDeleteService(index)}
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </div>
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

            {/* INVENTORY */}
            {!settingsQuery.isLoading && activeMenu === "inventory" && (
              <div className="space-y-3 sm:space-y-4">
                {inventoryRows.length === 0 ? (
                  <div className="rounded-lg border border-border bg-card px-4 py-12 text-center sm:px-6 sm:py-16">
                    <div className="mx-auto flex size-10 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground sm:size-11">
                      <Boxes className="size-4 sm:size-5" />
                    </div>
                    <h2 className="mt-3 text-sm font-semibold text-foreground sm:text-base">
                      No products to track stock for
                    </h2>
                    <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground sm:text-sm">
                      Inventory manages stock quantities for products already in your catalog. Add
                      products first, then come back here to record stock.
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-4 h-8 rounded-md px-3.5 text-xs"
                      onClick={() => setMenu("products")}
                    >
                      Go to Products
                    </Button>
                  </div>
                ) : (
                  <>
                    {/* Stock Summary KPI Row */}
                    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3.5">
                      <div className="rounded-xl border border-border bg-card p-3 sm:p-3.5">
                        <p className="text-[11px] text-muted-foreground sm:text-xs">
                          Units on hand
                        </p>
                        <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground sm:text-xl">
                          {inventorySummary.totalUnits.toLocaleString("en-US")}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-3 sm:p-3.5">
                        <p className="text-[11px] text-muted-foreground sm:text-xs">
                          Healthy stock
                        </p>
                        <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground sm:text-xl">
                          {inventorySummary.inStock}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-3 sm:p-3.5">
                        <p className="text-[11px] text-muted-foreground sm:text-xs">Low stock</p>
                        <p
                          className={cn(
                            "mt-1 font-mono text-lg font-semibold tabular-nums sm:text-xl",
                            inventorySummary.low > 0
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-foreground",
                          )}
                        >
                          {inventorySummary.low}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-3 sm:p-3.5">
                        <p className="text-[11px] text-muted-foreground sm:text-xs">Out of stock</p>
                        <p
                          className={cn(
                            "mt-1 font-mono text-lg font-semibold tabular-nums sm:text-xl",
                            inventorySummary.out > 0 ? "text-destructive" : "text-foreground",
                          )}
                        >
                          {inventorySummary.out}
                        </p>
                      </div>
                    </div>

                    {/* Stock Filter & Search Toolbar */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center rounded-lg border border-border bg-card p-0.5">
                        {(
                          [
                            { id: "all", label: `All (${inventoryRows.length})` },
                            { id: "in_stock", label: `In stock (${inventorySummary.inStock})` },
                            { id: "low", label: `Low (${inventorySummary.low})` },
                            { id: "out", label: `Out (${inventorySummary.out})` },
                            ...(inventorySummary.untracked > 0
                              ? [
                                  {
                                    id: "untracked",
                                    label: `Untracked (${inventorySummary.untracked})`,
                                  } as const,
                                ]
                              : []),
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setInventoryFilter(tab.id)}
                            className={cn(
                              "cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors sm:text-xs",
                              inventoryFilter === tab.id
                                ? "bg-foreground text-background"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="relative w-full sm:w-64">
                        <Search
                          className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <Input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder={searchPlaceholder}
                          className="h-8 rounded-md pl-8 text-xs"
                        />
                      </div>
                    </div>

                    {filteredInventory.length === 0 ? (
                      <div className="rounded-lg border border-border bg-card px-4 py-10 text-center">
                        <p className="text-xs font-medium text-foreground sm:text-sm">
                          No matching inventory items
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-3 h-7 rounded-md px-3 text-xs"
                          onClick={() => {
                            setInventoryFilter("all");
                            setSearch("");
                          }}
                        >
                          Clear filters
                        </Button>
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-lg border border-border bg-card">
                        {/* Mobile cards */}
                        <div className="divide-y divide-border sm:hidden">
                          {filteredInventory.map((row) => {
                            const count = parseStockCount(row.stock);
                            const barPct =
                              count === null
                                ? 0
                                : Math.min(
                                    100,
                                    Math.round((count / Math.max(row.threshold * 3, 15)) * 100),
                                  );
                            return (
                              <div key={row.rowKey} className="space-y-2 p-3">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-medium text-foreground">
                                      {row.productName}
                                      {row.variantName ? ` — ${row.variantName}` : ""}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                                      <span className={STOCK_BADGE[row.health].className}>
                                        {STOCK_BADGE[row.health].label}
                                      </span>{" "}
                                      · Alert ≤ {row.threshold}
                                    </p>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 shrink-0 rounded-md px-2 text-[11px]"
                                    onClick={() => {
                                      setStockDialogRowKey(row.rowKey);
                                      setStockDialogOpen(true);
                                    }}
                                  >
                                    Record
                                  </Button>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                                    <div
                                      className={cn(
                                        "h-full transition-[width]",
                                        row.health === "out"
                                          ? "bg-red-600"
                                          : row.health === "low"
                                            ? "bg-amber-500"
                                            : "bg-emerald-600",
                                      )}
                                      style={{ width: `${barPct}%` }}
                                    />
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      className="size-6 rounded-md"
                                      disabled={saving || count === null || count <= 0}
                                      aria-label="Decrease stock by 1"
                                      onClick={() =>
                                        void handleAdjustStock(
                                          row.productIndex,
                                          row.variantIndex,
                                          String(Math.max(0, (count ?? 0) - 1)),
                                        )
                                      }
                                    >
                                      <Minus className="size-3" />
                                    </Button>
                                    <span className="min-w-8 text-center font-mono text-xs font-medium tabular-nums text-foreground">
                                      {row.stock}
                                    </span>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      className="size-6 rounded-md"
                                      disabled={saving}
                                      aria-label="Increase stock by 1"
                                      onClick={() =>
                                        void handleAdjustStock(
                                          row.productIndex,
                                          row.variantIndex,
                                          String((count ?? 0) + 1),
                                        )
                                      }
                                    >
                                      <Plus className="size-3" />
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop stock ledger table */}
                        <div className="hidden overflow-x-auto sm:block">
                          <table className="w-full text-left text-[13px]">
                            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                              <tr>
                                <th className="px-4 py-2.5 font-medium">Product / Variant</th>
                                <th className="px-4 py-2.5 font-medium">Alert level</th>
                                <th className="px-4 py-2.5 font-medium">Stock health</th>
                                <th className="px-4 py-2.5 text-right font-medium">On hand</th>
                                <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {filteredInventory.map((row) => {
                                const count = parseStockCount(row.stock);
                                const barPct =
                                  count === null
                                    ? 0
                                    : Math.min(
                                        100,
                                        Math.round((count / Math.max(row.threshold * 3, 15)) * 100),
                                      );
                                return (
                                  <tr key={row.rowKey} className="hover:bg-muted/30">
                                    <td className="px-4 py-2.5 align-middle">
                                      <p className="font-medium text-foreground">
                                        {row.productName}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        {[row.variantName, row.category]
                                          .filter(Boolean)
                                          .join(" · ")}
                                      </p>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 align-middle font-mono text-xs text-muted-foreground">
                                      ≤ {row.threshold} units
                                    </td>
                                    <td className="px-4 py-2.5 align-middle">
                                      <div className="flex max-w-[170px] items-center gap-2.5">
                                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                                          <div
                                            className={cn(
                                              "h-full transition-[width]",
                                              row.health === "out"
                                                ? "bg-red-600"
                                                : row.health === "low"
                                                  ? "bg-amber-500"
                                                  : "bg-emerald-600",
                                            )}
                                            style={{ width: `${barPct}%` }}
                                          />
                                        </div>
                                        <span
                                          className={cn(
                                            "w-20 shrink-0 text-xs font-medium",
                                            STOCK_BADGE[row.health].className,
                                          )}
                                        >
                                          {STOCK_BADGE[row.health].label}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 align-middle">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          className="size-7 rounded-md"
                                          disabled={saving || count === null || count <= 0}
                                          aria-label="Decrease stock by 1"
                                          onClick={() =>
                                            void handleAdjustStock(
                                              row.productIndex,
                                              row.variantIndex,
                                              String(Math.max(0, (count ?? 0) - 1)),
                                            )
                                          }
                                        >
                                          <Minus className="size-3.5" />
                                        </Button>
                                        <span className="min-w-12 text-center font-mono text-xs font-semibold tabular-nums text-foreground">
                                          {row.stock}
                                        </span>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          className="size-7 rounded-md"
                                          disabled={saving}
                                          aria-label="Increase stock by 1"
                                          onClick={() =>
                                            void handleAdjustStock(
                                              row.productIndex,
                                              row.variantIndex,
                                              String((count ?? 0) + 1),
                                            )
                                          }
                                        >
                                          <Plus className="size-3.5" />
                                        </Button>
                                      </div>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 text-right align-middle">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-7 rounded-md px-2.5 text-xs"
                                        onClick={() => {
                                          setStockDialogRowKey(row.rowKey);
                                          setStockDialogOpen(true);
                                        }}
                                      >
                                        Record stock
                                      </Button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ORDERS / BOOKINGS */}
            {!settingsQuery.isLoading && activeMenu === "orders" && (
              <div className="space-y-3 sm:space-y-4">
                {orders.length > 0 && (
                  <>
                    {/* Summary KPI Row */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                      <div className="rounded-lg border border-border bg-card p-2.5 sm:p-3.5">
                        <p className="text-[10.5px] text-muted-foreground sm:text-xs">
                          Total {orderPlural}
                        </p>
                        <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-foreground sm:mt-1 sm:text-xl">
                          {orders.length}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-card p-2.5 sm:p-3.5">
                        <p className="text-[10.5px] text-muted-foreground sm:text-xs">
                          {isServices ? "Pending" : "Open"}
                        </p>
                        <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-foreground sm:mt-1 sm:text-xl">
                          {isServices ? pendingOrdersCount : openOrdersCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-card p-2.5 sm:p-3.5">
                        <p className="text-[10.5px] text-muted-foreground sm:text-xs">
                          {isServices ? "Confirmed & active" : "Paid"}
                        </p>
                        <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-foreground sm:mt-1 sm:text-xl">
                          {isServices ? confirmedOrdersCount : paidOrdersCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-card p-2.5 sm:p-3.5">
                        <p className="text-[10.5px] text-muted-foreground sm:text-xs">Revenue</p>
                        <p className="mt-0.5 truncate font-mono text-base font-semibold tabular-nums text-foreground sm:mt-1 sm:text-xl">
                          {totalRevenueDisplay}
                        </p>
                      </div>
                    </div>

                    {/* Filters Toolbar */}
                    <div className="space-y-2">
                      <div
                        ref={orderTabListRef}
                        className="flex w-full min-w-0 items-center gap-1 overflow-x-auto scroll-smooth rounded-md border border-border bg-muted/35 p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                        role="tablist"
                        aria-label={`${ordersTitle} status filter`}
                      >
                        {(["all", ...ORDER_STATUSES] as const).map((statusKey) => {
                          const active = orderFilter === statusKey;
                          const label =
                            statusKey === "all" ? "All" : orderStatusLabel(statusKey, isServices);
                          return (
                            <button
                              key={statusKey}
                              ref={(el) => {
                                orderTabRefs.current[statusKey] = el;
                              }}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={(e) => {
                                setOrderFilter(statusKey);
                                const container = orderTabListRef.current;
                                if (!container) return;
                                const containerRect = container.getBoundingClientRect();
                                const tabRect = e.currentTarget.getBoundingClientRect();
                                const targetLeft =
                                  container.scrollLeft +
                                  (tabRect.left - containerRect.left) -
                                  container.clientWidth / 2 +
                                  tabRect.width / 2;
                                const maxScroll = Math.max(
                                  0,
                                  container.scrollWidth - container.clientWidth,
                                );
                                container.scrollTo({
                                  left: Math.min(maxScroll, Math.max(0, targetLeft)),
                                  behavior: "smooth",
                                });
                              }}
                              className={cn(
                                "shrink-0 cursor-pointer whitespace-nowrap rounded px-2.5 py-1 text-[11px] capitalize transition-colors sm:px-3 sm:text-xs",
                                active
                                  ? "bg-background font-medium text-foreground shadow-sm"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {label}
                              <span className="ml-1 font-mono text-[10px] tabular-nums opacity-70 sm:text-[10.5px]">
                                {orderStatusCounts[statusKey]}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                        <div className="relative w-full sm:max-w-xs sm:flex-1">
                          <Search
                            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={searchPlaceholder}
                            className="h-8 rounded-md pl-8 text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                          <select
                            aria-label={`Filter ${orderPlural} by payment status`}
                            value={paymentFilter}
                            onChange={(e) =>
                              setPaymentFilter(e.target.value as PaymentStatus | "all")
                            }
                            className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                          >
                            <option value="all">All payments</option>
                            {PAYMENT_STATUSES.map((p) => (
                              <option key={p} value={p}>
                                {paymentStatusLabel(p)}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={`Filter ${orderPlural} by source`}
                            value={sourceFilter}
                            onChange={(e) =>
                              setSourceFilter(e.target.value as "all" | "ai_agent" | "manual")
                            }
                            className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                          >
                            <option value="all">All sources</option>
                            <option value="ai_agent">AI agent</option>
                            <option value="manual">Manual</option>
                          </select>
                        </div>
                        <div className="flex items-center justify-between gap-2 sm:ml-auto">
                          <p className="text-[11px] tabular-nums text-muted-foreground sm:text-xs">
                            {filteredOrders.length} of {orders.length} {orderPlural}
                          </p>
                          {hasActiveOrderFilters && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 rounded-md px-2 text-[11px] text-muted-foreground hover:text-foreground sm:text-xs"
                              onClick={resetOrderFilters}
                            >
                              <X className="size-3" /> Clear
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {filteredOrders.length === 0 ? (
                  <div className="rounded-lg border border-border bg-card px-4 py-8 text-center sm:px-6 sm:py-14">
                    <p className="text-xs font-medium text-foreground sm:text-sm">
                      {orders.length === 0
                        ? `No ${orderPlural} recorded yet`
                        : `No ${orderPlural} match your filters`}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                      {orders.length > 0 && hasActiveOrderFilters
                        ? "Try adjusting your status, payment, source, or search filters."
                        : isServices
                          ? "Bookings placed in WhatsApp or added manually appear here."
                          : "Orders placed in WhatsApp or added manually appear here."}
                    </p>
                    <div className="mt-3 flex flex-wrap justify-center gap-2 sm:mt-4">
                      {orders.length > 0 && hasActiveOrderFilters && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
                          onClick={resetOrderFilters}
                        >
                          Clear filters
                        </Button>
                      )}
                      <Button
                        size="sm"
                        className="h-7 rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
                        onClick={() => {
                          setPresetOrderCustomer(null);
                          setOrderDialogOpen(true);
                        }}
                      >
                        <Plus className="size-3 sm:size-3.5" /> New {orderSingular}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {/* Mobile compact cards */}
                    <div className="divide-y divide-border sm:hidden">
                      {filteredOrders.map((order: CommerceOrder) => (
                        <div key={order.id} className="space-y-2 p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setDetailDrawerItem({
                                  type: "order",
                                  orderId: order.id,
                                })
                              }
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[11px] font-semibold tabular-nums text-foreground">
                                  {order.orderNumber}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                  {order.source === "ai_agent" ? "AI" : "Manual"} ·{" "}
                                  {new Date(order.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-xs font-medium text-foreground">
                                {order.customerName}
                              </p>
                              <p className="truncate text-[10.5px] text-muted-foreground">
                                {order.items
                                  .map(
                                    (line) =>
                                      `${line.quantity}× ${line.name}${line.variant ? ` (${line.variant})` : ""}`,
                                  )
                                  .join(", ")}
                              </p>
                            </button>
                            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                              {order.total}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <select
                              aria-label={`${isServices ? "Booking" : "Order"} ${order.orderNumber} status`}
                              disabled={saving}
                              value={order.status}
                              onChange={(e) =>
                                void handleOrderStatusChange(
                                  order.id,
                                  e.target.value as OrderStatus,
                                )
                              }
                              className={cn(
                                "h-6 rounded border px-1.5 text-[10.5px] font-medium",
                                ORDER_STATUS_CLASS[order.status],
                              )}
                            >
                              {ORDER_STATUSES.map((s) => (
                                <option key={s} value={s} className="bg-background text-foreground">
                                  {orderStatusLabel(s, isServices)}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label={`${isServices ? "Booking" : "Order"} ${order.orderNumber} payment status`}
                              disabled={saving}
                              value={order.paymentStatus}
                              onChange={(e) =>
                                void handleOrderStatusChange(
                                  order.id,
                                  order.status,
                                  e.target.value as PaymentStatus,
                                )
                              }
                              className="h-6 rounded border border-border bg-background px-1.5 text-[10.5px] text-foreground"
                            >
                              {PAYMENT_STATUSES.map((p) => (
                                <option key={p} value={p}>
                                  {paymentStatusLabel(p)}
                                </option>
                              ))}
                            </select>
                            <div className="ml-auto inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="size-7 rounded-md"
                                aria-label={`View ${orderSingular} ${order.orderNumber} details`}
                                title={`View ${orderSingular} details`}
                                onClick={() =>
                                  setDetailDrawerItem({
                                    type: "order",
                                    orderId: order.id,
                                  })
                                }
                              >
                                <Eye className="size-3.5" />
                              </Button>
                              {order.conversationId && (
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="icon"
                                  className="size-7 rounded-md"
                                  title="Open WhatsApp chat"
                                >
                                  <Link
                                    to="/inbox"
                                    search={{ chat: order.conversationId }}
                                    aria-label={`Open chat with ${order.customerName}`}
                                  >
                                    <MessageSquare className="size-3.5" />
                                  </Link>
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">
                              {isServices ? "Booking" : "Order"}
                            </th>
                            <th className="px-4 py-2.5 font-medium">Customer</th>
                            <th className="px-4 py-2.5 font-medium">
                              {isServices ? "Services" : "Items"}
                            </th>
                            <th className="px-4 py-2.5 text-right font-medium">Total</th>
                            <th className="px-4 py-2.5 font-medium">Status</th>
                            <th className="px-4 py-2.5 font-medium">Payment</th>
                            <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {filteredOrders.map((order: CommerceOrder) => (
                            <tr key={order.id} className="hover:bg-muted/30">
                              <td className="whitespace-nowrap px-4 py-2.5 align-top">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDetailDrawerItem({
                                      type: "order",
                                      orderId: order.id,
                                    })
                                  }
                                  className="cursor-pointer text-left hover:underline"
                                >
                                  <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                                    {order.orderNumber}
                                  </span>
                                </button>
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {order.source === "ai_agent" ? "AI agent" : "Manual"} ·{" "}
                                  {new Date(order.createdAt).toLocaleDateString()}
                                </p>
                              </td>
                              <td className="px-4 py-2.5 align-top">
                                <p className="font-medium text-foreground">{order.customerName}</p>
                                <p className="font-mono text-xs text-muted-foreground">
                                  {order.customerPhone || "—"}
                                </p>
                              </td>
                              <td className="px-4 py-2.5 align-top text-xs text-foreground">
                                <ul className="space-y-0.5">
                                  {order.items.map((line, i) => (
                                    <li key={i} className="max-w-[16rem] truncate">
                                      <span className="font-mono tabular-nums">
                                        {line.quantity}×
                                      </span>{" "}
                                      {line.name}
                                      {line.variant ? ` (${line.variant})` : ""}
                                    </li>
                                  ))}
                                </ul>
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right align-top font-mono text-xs font-semibold tabular-nums text-foreground">
                                {order.total}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 align-top">
                                <select
                                  aria-label={`${isServices ? "Booking" : "Order"} ${order.orderNumber} status`}
                                  disabled={saving}
                                  value={order.status}
                                  onChange={(e) =>
                                    void handleOrderStatusChange(
                                      order.id,
                                      e.target.value as OrderStatus,
                                    )
                                  }
                                  className={cn(
                                    "h-7 rounded-md border px-2 text-xs font-medium",
                                    ORDER_STATUS_CLASS[order.status],
                                  )}
                                >
                                  {ORDER_STATUSES.map((s) => (
                                    <option
                                      key={s}
                                      value={s}
                                      className="bg-background text-foreground"
                                    >
                                      {orderStatusLabel(s, isServices)}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 align-top">
                                <select
                                  aria-label={`${isServices ? "Booking" : "Order"} ${order.orderNumber} payment status`}
                                  disabled={saving}
                                  value={order.paymentStatus}
                                  onChange={(e) =>
                                    void handleOrderStatusChange(
                                      order.id,
                                      order.status,
                                      e.target.value as PaymentStatus,
                                    )
                                  }
                                  className="h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                                >
                                  {PAYMENT_STATUSES.map((p) => (
                                    <option key={p} value={p}>
                                      {paymentStatusLabel(p)}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right align-top">
                                <div className="inline-flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="size-7 rounded-md"
                                    aria-label={`View ${orderSingular} ${order.orderNumber} details`}
                                    title={`View ${orderSingular} details`}
                                    onClick={() =>
                                      setDetailDrawerItem({
                                        type: "order",
                                        orderId: order.id,
                                      })
                                    }
                                  >
                                    <Eye className="size-3.5" />
                                  </Button>
                                  {order.conversationId && (
                                    <Button
                                      asChild
                                      variant="ghost"
                                      size="icon"
                                      className="size-7 rounded-md"
                                      title="Open WhatsApp chat"
                                    >
                                      <Link
                                        to="/inbox"
                                        search={{ chat: order.conversationId }}
                                        aria-label={`Open chat with ${order.customerName}`}
                                      >
                                        <MessageSquare className="size-3.5" />
                                      </Link>
                                    </Button>
                                  )}
                                </div>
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

            {/* CUSTOMERS */}
            {!settingsQuery.isLoading && activeMenu === "customers" && (
              <div>
                {filteredCustomers.length === 0 ? (
                  <div className="rounded-lg border border-border bg-card px-4 py-8 text-center sm:px-6 sm:py-14">
                    <p className="text-xs font-medium text-foreground sm:text-sm">
                      {term ? "No matching customers" : "No customers yet"}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                      WhatsApp contacts appear automatically as messages arrive.
                    </p>
                    <Button
                      size="sm"
                      className="mt-3 h-7 rounded-md px-2.5 text-[11px] sm:mt-4 sm:h-8 sm:px-3 sm:text-xs"
                      onClick={() => {
                        setEditingCustomer(null);
                        setCustomerDialogOpen(true);
                      }}
                    >
                      <Plus className="size-3 sm:size-3.5" /> Add customer
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {/* Mobile compact cards */}
                    <div className="divide-y divide-border sm:hidden">
                      {filteredCustomers.map((customer) => (
                        <div key={customer.id} className="space-y-1.5 p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-foreground">
                                {customer.name}
                              </p>
                              <p className="font-mono text-[10.5px] text-muted-foreground">
                                {customer.phone}
                              </p>
                              {customer.email && (
                                <p className="truncate text-[10.5px] text-muted-foreground">
                                  {customer.email}
                                </p>
                              )}
                            </div>
                            <div className="shrink-0 text-right font-mono tabular-nums">
                              <p className="text-xs font-semibold text-foreground">
                                {customer.totalSpend}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {customer.orderCount} {orderPlural}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <p className="min-w-0 truncate text-[10px] text-muted-foreground">
                              {customer.tags.length > 0
                                ? customer.tags.join(" · ")
                                : customer.address || ""}
                            </p>
                            <div className="inline-flex shrink-0 items-center gap-1">
                              {customer.conversationId && (
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="icon"
                                  className="size-6 rounded-md"
                                  title="Open WhatsApp chat"
                                >
                                  <Link
                                    to="/inbox"
                                    search={{ chat: customer.conversationId }}
                                    aria-label={`Chat with ${customer.name}`}
                                  >
                                    <MessageSquare className="size-3" />
                                  </Link>
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-6 rounded-md px-2 text-[10.5px]"
                                onClick={() => {
                                  setPresetOrderCustomer(customer);
                                  setOrderDialogOpen(true);
                                }}
                              >
                                <Plus className="size-2.5" /> {isServices ? "Booking" : "Order"}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-6 rounded-md px-2 text-[10.5px]"
                                aria-label={`Edit ${customer.name}`}
                                onClick={() => {
                                  setEditingCustomer(customer);
                                  setCustomerDialogOpen(true);
                                }}
                              >
                                Edit
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full text-left text-[13px]">
                        <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Customer</th>
                            <th className="px-4 py-2.5 font-medium">Phone / Email</th>
                            <th className="px-4 py-2.5 text-right font-medium">{ordersTitle}</th>
                            <th className="px-4 py-2.5 text-right font-medium">Spend</th>
                            <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {filteredCustomers.map((customer) => (
                            <tr key={customer.id} className="hover:bg-muted/30">
                              <td className="px-4 py-2.5 align-top">
                                <p className="font-medium text-foreground">{customer.name}</p>
                                {customer.address && (
                                  <p className="mt-0.5 text-xs text-muted-foreground">
                                    {customer.address}
                                  </p>
                                )}
                                {customer.tags.length > 0 && (
                                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                                    {customer.tags.join(" · ")}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-2.5 align-top text-xs">
                                <p className="font-mono text-foreground">{customer.phone}</p>
                                {customer.email && (
                                  <p className="text-muted-foreground">{customer.email}</p>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right align-top font-mono text-xs tabular-nums text-foreground">
                                {customer.orderCount}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right align-top font-mono text-xs font-semibold tabular-nums text-foreground">
                                {customer.totalSpend}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right align-top">
                                <div className="inline-flex items-center gap-1">
                                  {customer.conversationId && (
                                    <Button
                                      asChild
                                      variant="ghost"
                                      size="icon"
                                      className="size-7 rounded-md"
                                      title="Open WhatsApp chat"
                                    >
                                      <Link
                                        to="/inbox"
                                        search={{ chat: customer.conversationId }}
                                        aria-label={`Chat with ${customer.name}`}
                                      >
                                        <MessageSquare className="size-3.5" />
                                      </Link>
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 rounded-md px-2 text-xs"
                                    onClick={() => {
                                      setPresetOrderCustomer(customer);
                                      setOrderDialogOpen(true);
                                    }}
                                  >
                                    <Plus className="size-3" /> {isServices ? "Booking" : "Order"}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 rounded-md px-2.5 text-xs"
                                    aria-label={`Edit ${customer.name}`}
                                    onClick={() => {
                                      setEditingCustomer(customer);
                                      setCustomerDialogOpen(true);
                                    }}
                                  >
                                    Edit
                                  </Button>
                                </div>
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

            {/* REVENUE */}
            {!settingsQuery.isLoading && activeMenu === "revenue" && (
              <RevenueDashboard
                orders={orders}
                products={knowledge?.productsStructured ?? []}
                currencyCode={currencyCode}
                offeringMode={offeringMode}
                onCreateOrder={() => {
                  setPresetOrderCustomer(null);
                  setOrderDialogOpen(true);
                }}
                onOpenOrder={(orderId) => setDetailDrawerItem({ type: "order", orderId })}
                onOpenCurrencySettings={() => {
                  setMenu("profile");
                  setProfileEditing(true);
                }}
              />
            )}

            {/* BUSINESS PROFILE */}
            {!settingsQuery.isLoading && activeMenu === "profile" && settings && (
              <BusinessProfileSection
                settings={settings}
                editing={profileEditing}
                onEditingChange={setProfileEditing}
                onStatusChange={setProfileStatus}
                actionRef={profileActionRef}
              />
            )}
          </div>
        </main>
      </div>

      {/* Dialogs */}
      <ProductDialog
        open={productDialogOpen}
        onOpenChange={(open) => {
          setProductDialogOpen(open);
          if (!open) setEditingProduct(null);
        }}
        initial={editingProduct?.item ?? null}
        categories={productCategories}
        saving={saving}
        onSubmit={handleSaveProduct}
      />
      <ServiceDialog
        open={serviceDialogOpen}
        onOpenChange={(open) => {
          setServiceDialogOpen(open);
          if (!open) setEditingService(null);
        }}
        initial={editingService?.item ?? null}
        saving={saving}
        onSubmit={handleSaveService}
      />
      <OrderDialog
        open={orderDialogOpen}
        onOpenChange={(open) => {
          setOrderDialogOpen(open);
          if (!open) setPresetOrderCustomer(null);
        }}
        offeringMode={offeringMode}
        products={knowledge?.productsStructured ?? []}
        services={knowledge?.servicesStructured ?? []}
        customers={unifiedCustomers}
        presetCustomer={presetOrderCustomer}
        currencyPrefix={currencyPrefix}
        saving={saving}
        onAddCatalogItem={() => {
          if (isServices) {
            setEditingService(null);
            setMenu("services");
            setServiceDialogOpen(true);
          } else {
            setEditingProduct(null);
            setMenu("products");
            setProductDialogOpen(true);
          }
        }}
        onSubmit={handleCreateOrder}
      />
      <CustomerDialog
        open={customerDialogOpen}
        onOpenChange={(open) => {
          setCustomerDialogOpen(open);
          if (!open) setEditingCustomer(null);
        }}
        initial={editingCustomer}
        saving={saving}
        onSubmit={handleSaveCustomer}
      />
      <StockDialog
        open={stockDialogOpen}
        onOpenChange={(open) => {
          setStockDialogOpen(open);
          if (!open) setStockDialogRowKey(null);
        }}
        products={knowledge?.productsStructured ?? []}
        initialRowKey={stockDialogRowKey}
        saving={saving}
        onGoToProducts={() => setMenu("products")}
        onSubmit={handleRecordStockBatch}
      />

      {/* Right-side Detail Drawer for Products, Services, Orders, and Bookings */}
      <Sheet
        open={Boolean(detailDrawerItem)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailDrawerItem(null);
            setConfirmDeleteOrderId(null);
          }
        }}
      >
        <SheetContent
          side="right"
          className={cn(
            "flex flex-col gap-0 overflow-hidden p-0",
            detailDrawerItem?.type === "product"
              ? "w-[min(94vw,24rem)] sm:w-full sm:max-w-sm"
              : "sidebar-scroll w-[min(94vw,24rem)] overflow-y-auto px-4 pb-6 sm:w-full sm:max-w-lg sm:px-6",
          )}
        >
          <SheetHeader
            className={cn(
              "border-b border-border pr-10 text-left",
              detailDrawerItem?.type === "product"
                ? "shrink-0 px-4 pb-3 pt-4 sm:px-5"
                : "pb-3 pr-7 sm:pb-4 sm:pr-8",
            )}
          >
            <SheetTitle className="text-sm font-semibold sm:text-base">
              {detailDrawerItem?.type === "product"
                ? "Product details"
                : detailDrawerItem?.type === "service"
                  ? "Service details"
                  : isServices
                    ? "Booking details"
                    : "Order details"}
            </SheetTitle>
            <SheetDescription className="text-xs">
              {detailDrawerItem?.type === "order"
                ? "Customer details, line items, notes, and status controls."
                : "Catalog record used when quoting customers on WhatsApp."}
            </SheetDescription>
          </SheetHeader>

          {detailDrawerItem?.type === "product" &&
            (() => {
              const p = detailDrawerItem.product;
              const profitInfo = computeProductProfit(p.price, p.costPrice, currencyPrefix);
              const discountPct = computeDiscountPercent(p.price, p.compareAtPrice);
              const health = stockHealth(p.stock);
              return (
                <>
                  <div className="modal-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5 text-xs sm:px-5">
                    {p.imageUrl && (
                      <div className="overflow-hidden rounded-lg border border-border bg-muted">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          decoding="async"
                          className="aspect-[16/9] max-h-40 w-full object-cover"
                        />
                      </div>
                    )}

                    {/* Title + Category + Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{p.name}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {[p.category || "Uncategorized", p.sku && `SKU ${p.sku}`]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium capitalize text-foreground">
                        {p.status ?? "active"}
                      </span>
                    </div>

                    {/* Compact 2x2 metrics card */}
                    <div className="overflow-hidden rounded-lg border border-border bg-card">
                      <div className="grid grid-cols-2 divide-x divide-border">
                        <div className="px-3 py-2">
                          <p className="text-[11px] text-muted-foreground">Price</p>
                          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                            <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                              {p.price || "—"}
                            </p>
                            {discountPct !== null && (
                              <span className="font-mono text-[10px] tabular-nums text-muted-foreground line-through">
                                {p.compareAtPrice}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="px-3 py-2">
                          <p className="text-[11px] text-muted-foreground">Stock</p>
                          <p className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                            <span
                              className={cn("size-1.5 rounded-full", STOCK_BADGE[health].dot)}
                            />
                            {p.stock || "Untracked"}
                          </p>
                        </div>
                      </div>
                      {(p.costPrice || profitInfo) && (
                        <div className="grid grid-cols-2 divide-x divide-border border-t border-border bg-muted/20">
                          <div className="px-3 py-2">
                            <p className="text-[11px] text-muted-foreground">Cost / item</p>
                            <p className="mt-0.5 font-mono text-xs font-medium tabular-nums text-foreground">
                              {p.costPrice || "—"}
                            </p>
                          </div>
                          <div className="px-3 py-2">
                            <p className="text-[11px] text-muted-foreground">Gross profit</p>
                            {profitInfo ? (
                              <p
                                className={cn(
                                  "mt-0.5 font-mono text-xs font-semibold tabular-nums",
                                  profitInfo.profit < 0 ? "text-destructive" : "text-foreground",
                                )}
                              >
                                {profitInfo.profitFormatted}{" "}
                                <span className="text-[10.5px] font-normal text-muted-foreground">
                                  ({profitInfo.marginPct.toFixed(1)}%)
                                </span>
                              </p>
                            ) : (
                              <p className="mt-0.5 font-mono text-xs text-muted-foreground">—</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Description */}
                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-muted-foreground">Description</p>
                      <p className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs leading-relaxed text-foreground">
                        {p.description || "No description provided."}
                      </p>
                    </div>

                    {/* Variants */}
                    {p.variants.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          Variants ({p.variants.length})
                        </p>
                        <div className="divide-y divide-border rounded-lg border border-border bg-card">
                          {p.variants.map((v, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">{v.name}</p>
                                {v.sku && (
                                  <p className="font-mono text-[11px] text-muted-foreground">
                                    SKU: {v.sku}
                                  </p>
                                )}
                              </div>
                              <div className="shrink-0 text-right font-mono tabular-nums">
                                <p className="font-semibold text-foreground">
                                  {v.price || p.price || "—"}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  Stock: {v.stock || p.stock || "—"}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 border-t border-border px-4 py-3 sm:px-5">
                    <Button
                      type="button"
                      className="h-9 w-full rounded-lg bg-foreground text-xs font-medium text-background hover:bg-foreground/90"
                      onClick={() => {
                        const item = detailDrawerItem.product;
                        const index = detailDrawerItem.index;
                        setDetailDrawerItem(null);
                        setEditingProduct({ item, index });
                        setProductDialogOpen(true);
                      }}
                    >
                      Edit product
                    </Button>
                  </div>
                </>
              );
            })()}

          {detailDrawerItem?.type === "service" && (
            <div className="mt-3.5 space-y-3.5 text-xs sm:mt-5 sm:space-y-5 sm:text-sm">
              {detailDrawerItem.service.imageUrl && (
                <div className="overflow-hidden rounded-lg border border-border bg-muted">
                  <img
                    src={detailDrawerItem.service.imageUrl}
                    alt={detailDrawerItem.service.name}
                    decoding="async"
                    className="aspect-video w-full object-cover"
                  />
                </div>
              )}
              <div>
                <p className="text-[11px] text-muted-foreground sm:text-xs">Name</p>
                <p className="mt-0.5 text-sm font-semibold text-foreground sm:mt-1 sm:text-base">
                  {detailDrawerItem.service.name}
                </p>
              </div>
              <div className="grid grid-cols-2 divide-x divide-border rounded-lg border border-border bg-card">
                <div className="p-2.5 sm:p-3">
                  <p className="text-[11px] text-muted-foreground sm:text-xs">Price</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground sm:mt-1 sm:text-base">
                    {detailDrawerItem.service.price || "—"}
                  </p>
                </div>
                <div className="p-2.5 sm:p-3">
                  <p className="text-[11px] text-muted-foreground sm:text-xs">Duration</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground sm:mt-1 sm:text-base">
                    {detailDrawerItem.service.duration || "Standard"}
                  </p>
                </div>
              </div>
              {detailDrawerItem.service.category && (
                <div className="rounded-lg border border-border bg-card p-2.5 sm:p-3">
                  <p className="text-[11px] text-muted-foreground sm:text-xs">Category</p>
                  <p className="mt-0.5 text-xs text-foreground sm:mt-1 sm:text-sm">
                    {detailDrawerItem.service.category}
                  </p>
                </div>
              )}
              <div className="space-y-1.5">
                <p className="text-[11px] text-muted-foreground sm:text-xs">Description</p>
                <div className="rounded-lg border border-border bg-card p-2.5 text-xs leading-relaxed text-foreground sm:p-3.5 sm:text-sm">
                  {detailDrawerItem.service.description || "No description provided."}
                </div>
              </div>
              <div className="pt-1">
                <Button
                  type="button"
                  className="h-8 w-full rounded-md text-xs font-medium sm:h-9"
                  onClick={() => {
                    const item = detailDrawerItem.service;
                    const index = detailDrawerItem.index;
                    setDetailDrawerItem(null);
                    setEditingService({ item, index });
                    setServiceDialogOpen(true);
                  }}
                >
                  Edit service
                </Button>
              </div>
            </div>
          )}

          {detailDrawerItem?.type === "order" && selectedOrder && (
            <div className="mt-3.5 space-y-3.5 text-xs sm:mt-5 sm:space-y-5 sm:text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3 sm:gap-3 sm:pb-4">
                <div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-foreground sm:text-base">
                    {selectedOrder.orderNumber}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">
                    {selectedOrder.source === "ai_agent"
                      ? "Created by AI agent"
                      : "Created manually"}{" "}
                    · {new Date(selectedOrder.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-muted-foreground sm:text-xs">Total</p>
                  <p className="font-mono text-base font-semibold tabular-nums text-foreground sm:text-lg">
                    {selectedOrder.total}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    {isServices ? "Booking status" : "Order status"}
                  </span>
                  <select
                    aria-label={`${isServices ? "Booking" : "Order"} ${selectedOrder.orderNumber} status`}
                    disabled={saving}
                    value={selectedOrder.status}
                    onChange={(e) =>
                      void handleOrderStatusChange(selectedOrder.id, e.target.value as OrderStatus)
                    }
                    className={cn(
                      "h-9 w-full rounded-md border px-2.5 text-xs font-medium",
                      ORDER_STATUS_CLASS[selectedOrder.status],
                    )}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-background text-foreground">
                        {orderStatusLabel(s, isServices)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Payment status</span>
                  <select
                    aria-label={`${isServices ? "Booking" : "Order"} ${selectedOrder.orderNumber} payment status`}
                    disabled={saving}
                    value={selectedOrder.paymentStatus}
                    onChange={(e) =>
                      void handleOrderStatusChange(
                        selectedOrder.id,
                        selectedOrder.status,
                        e.target.value as PaymentStatus,
                      )
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                  >
                    {PAYMENT_STATUSES.map((p) => (
                      <option key={p} value={p}>
                        {paymentStatusLabel(p)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">Customer</p>
                <div className="space-y-1 rounded-lg border border-border bg-card p-3.5">
                  <p className="font-medium text-foreground">{selectedOrder.customerName}</p>
                  {selectedOrder.customerPhone ? (
                    <a
                      href={`tel:${selectedOrder.customerPhone}`}
                      className="inline-block font-mono text-xs text-muted-foreground hover:text-foreground hover:underline"
                    >
                      {selectedOrder.customerPhone}
                    </a>
                  ) : (
                    <p className="font-mono text-xs text-muted-foreground">No phone number</p>
                  )}
                  {selectedOrder.deliveryAddress && (
                    <p className="pt-1 text-xs text-foreground">
                      <span className="text-muted-foreground">
                        {isServices ? "Location: " : "Delivery address: "}
                      </span>
                      {selectedOrder.deliveryAddress}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">
                  {isServices ? "Services booked" : "Items"} ({selectedOrder.items.length})
                </p>
                <div className="divide-y divide-border rounded-lg border border-border bg-card">
                  {selectedOrder.items.map((line, i) => (
                    <div key={i} className="flex items-start justify-between gap-3 p-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">
                          <span className="font-mono tabular-nums">{line.quantity}×</span>{" "}
                          {line.name}
                        </p>
                        {line.variant && (
                          <p className="mt-0.5 text-muted-foreground">Variant: {line.variant}</p>
                        )}
                      </div>
                      <span className="shrink-0 font-mono tabular-nums text-foreground">
                        {line.unitPrice || "—"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedOrder.notes && (
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Notes</p>
                  <div className="rounded-lg border border-border bg-card p-3.5 text-xs leading-relaxed text-foreground">
                    {selectedOrder.notes}
                  </div>
                </div>
              )}

              <p className="text-[11px] text-muted-foreground">
                Last updated {new Date(selectedOrder.updatedAt).toLocaleString()}
              </p>

              <div className="flex flex-col gap-2 pt-1">
                {selectedOrder.conversationId && (
                  <Button asChild className="h-9 w-full rounded-md text-xs font-medium">
                    <Link
                      to="/inbox"
                      search={{ chat: selectedOrder.conversationId }}
                      onClick={() => setDetailDrawerItem(null)}
                    >
                      <MessageSquare className="size-3.5" /> Open WhatsApp chat
                    </Link>
                  </Button>
                )}
                {confirmDeleteOrderId === selectedOrder.id ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-md text-xs"
                      disabled={saving}
                      onClick={() => setConfirmDeleteOrderId(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="h-9 rounded-md text-xs"
                      disabled={saving}
                      onClick={() => void handleDeleteOrder(selectedOrder.id)}
                    >
                      <Trash2 className="size-3.5" /> Confirm delete
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 w-full rounded-md text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={saving}
                    onClick={() => setConfirmDeleteOrderId(selectedOrder.id)}
                  >
                    <Trash2 className="size-3.5" /> Delete {orderSingular}
                  </Button>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
