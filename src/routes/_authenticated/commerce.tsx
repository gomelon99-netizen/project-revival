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
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Minus,
  Package,
  PanelLeft,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { CustomerDialog } from "@/components/commerce/customer-dialog";
import { OrderDialog } from "@/components/commerce/order-dialog";
import { ProductDialog } from "@/components/commerce/product-dialog";
import { ServiceDialog } from "@/components/commerce/service-dialog";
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
  createOrderInKnowledge,
  flattenInventoryRows,
  isPopulatedProduct,
  isPopulatedService,
  mergeCustomersDirectory,
  parseLegacyProductsText,
  parseLegacyServicesText,
  parseStockCount,
  resolveOfferingMode,
  stockHealth,
  updateOrderStatusInKnowledge,
  upsertCustomerRecord,
  type UnifiedCustomer,
} from "@/lib/commerce/catalog";
import { conversationsQuery } from "@/lib/inbox-queries";
import { cn } from "@/lib/utils";

type CommerceMenu = "overview" | "products" | "services" | "inventory" | "orders" | "customers";

const NAV_ITEM_CLASS =
  "flex w-full cursor-pointer items-center justify-between gap-3 rounded-full px-3.5 py-2 text-left text-sm transition-colors";

export const Route = createFileRoute("/_authenticated/commerce")({
  head: () => ({
    meta: [
      { title: "Commerce — relay" },
      {
        name: "description",
        content: "Manage your catalog, orders, and customers for your AI agent.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CommerceDashboardPage,
});

const STOCK_BADGE: Record<
  "out" | "low" | "in_stock" | "untracked",
  { label: string; className: string }
> = {
  in_stock: {
    label: "In stock",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  low: {
    label: "Low stock",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
  },
  out: {
    label: "Out of stock",
    className:
      "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300",
  },
  untracked: {
    label: "Custom",
    className: "border-border bg-secondary text-muted-foreground",
  },
};

const ORDER_STATUS_CLASS: Record<OrderStatus, string> = {
  pending:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
  confirmed:
    "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300",
  preparing: "border-border bg-secondary text-foreground",
  fulfilled:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  cancelled:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300",
};

function CommerceDashboardPage() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const signOut = useSignOut();
  const queryClient = useQueryClient();
  const settingsQuery = useQuery(agentSettingsQuery());
  const chatsQuery = useQuery(conversationsQuery(""));
  const saveSettings = useServerFn(saveAgentSettings);

  const [menu, setMenu] = useState<CommerceMenu>("overview");
  const [search, setSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState<OrderStatus | "all">("all");
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const [detailDrawerItem, setDetailDrawerItem] = useState<{
    type: "product" | "service";
    product?: BusinessProduct;
    service?: BusinessService;
    index: number;
  } | null>(null);

  const settings = settingsQuery.data;
  const knowledge = settings?.knowledge;
  const offeringMode = knowledge ? resolveOfferingMode(knowledge) : "products";

  const sidebarMenus = useMemo(() => {
    const ordersLabel = offeringMode === "services" ? "Bookings" : "Orders";
    const items: { id: CommerceMenu; label: string; icon: typeof LayoutDashboard }[] = [
      { id: "overview", label: "Overview", icon: LayoutDashboard },
      ...(offeringMode === "products"
        ? ([
            { id: "products", label: "Products", icon: Package },
            { id: "inventory", label: "Inventory", icon: Boxes },
          ] as const)
        : ([{ id: "services", label: "Services", icon: Briefcase }] as const)),
      { id: "orders", label: ordersLabel, icon: ShoppingBag },
      { id: "customers", label: "Customers", icon: Users },
    ];
    return items;
  }, [offeringMode]);

  const activeMenu: CommerceMenu = sidebarMenus.some((m) => m.id === menu) ? menu : "overview";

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

  const unifiedCustomers = useMemo(
    () =>
      mergeCustomersDirectory({
        savedCustomers: knowledge?.customers ?? [],
        conversations: chatsQuery.data ?? [],
        orders,
      }),
    [knowledge?.customers, chatsQuery.data, orders],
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

  // Metrics
  const lowOrOutCount = useMemo(
    () => inventoryRows.filter((r) => r.health === "low" || r.health === "out").length,
    [inventoryRows],
  );
  const openOrdersCount = useMemo(
    () => orders.filter((o) => o.status !== "fulfilled" && o.status !== "cancelled").length,
    [orders],
  );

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

  const filteredInventory = useMemo(
    () =>
      inventoryRows.filter(
        (row) =>
          !term ||
          row.productName.toLowerCase().includes(term) ||
          (row.variantName ?? "").toLowerCase().includes(term) ||
          row.sku.toLowerCase().includes(term),
      ),
    [inventoryRows, term],
  );

  const filteredOrders = useMemo(
    () =>
      orders.filter((order) => {
        if (orderFilter !== "all" && order.status !== orderFilter) return false;
        if (!term) return true;
        return (
          order.orderNumber.toLowerCase().includes(term) ||
          order.customerName.toLowerCase().includes(term) ||
          order.customerPhone.toLowerCase().includes(term) ||
          order.items.some((item) => item.name.toLowerCase().includes(term))
        );
      }),
    [orders, orderFilter, term],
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
    await persistKnowledge(
      (prev) => ({
        ...prev,
        productsStructured: prev.productsStructured.filter((_, idx) => idx !== index),
      }),
      "Product removed.",
    );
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
    await persistKnowledge(
      (prev) => ({
        ...prev,
        servicesStructured: prev.servicesStructured.filter((_, idx) => idx !== index),
      }),
      "Service removed.",
    );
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
      "Order created.",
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
      "Order updated.",
    );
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
    await persistKnowledge(
      (prev) => ({
        ...prev,
        servicesStructured: [...prev.servicesStructured.filter(isPopulatedService), ...parsed],
      }),
      `Imported ${parsed.length} service${parsed.length === 1 ? "" : "s"} from Business profile.`,
    );
  };

  const primaryAction = () => {
    if (activeMenu === "orders") {
      setPresetOrderCustomer(null);
      setOrderDialogOpen(true);
      return;
    }
    if (activeMenu === "customers") {
      setEditingCustomer(null);
      setCustomerDialogOpen(true);
      return;
    }
    if (offeringMode === "services") {
      setEditingService(null);
      setServiceDialogOpen(true);
      return;
    }
    setEditingProduct(null);
    setProductDialogOpen(true);
  };

  const primaryActionLabel =
    activeMenu === "orders"
      ? "New order"
      : activeMenu === "customers"
        ? "Add customer"
        : offeringMode === "services"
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

  const storeTitle = knowledge?.businessName?.trim() || "Commerce";
  const pageMeta: Record<CommerceMenu, { title: string | null; subtitle: string }> = {
    overview: {
      title: storeTitle,
      subtitle:
        offeringMode === "services"
          ? "Live summary of your services, customer bookings, and WhatsApp contacts."
          : "Live summary of your product catalog, stock levels, orders, and customers.",
    },
    products: {
      title: null,
      subtitle:
        "Synced with your Business profile. Your AI agent quotes live prices and variants directly from here.",
    },
    services: {
      title: null,
      subtitle:
        "Synced with your Business profile. Your AI agent quotes service packages, pricing, and durations from here.",
    },
    inventory: {
      title: null,
      subtitle:
        "Track quantities by item and variant. Confirmed orders deduct stock automatically.",
    },
    orders: {
      title: null,
      subtitle:
        offeringMode === "services"
          ? "Manage service bookings created manually or captured by your AI agent inside WhatsApp."
          : "Manage orders created manually or captured by your AI agent inside WhatsApp.",
    },
    customers: {
      title: null,
      subtitle:
        "Customer profiles synced automatically with your WhatsApp conversations and orders.",
    },
  };

  const categorySubtitle = knowledge?.category?.trim()
    ? `${knowledge.category.trim()} · ${offeringMode === "services" ? "Services" : "Products"}`
    : offeringMode === "services"
      ? "Services dashboard"
      : "Products dashboard";

  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      {/* Mobile Header + Drawer */}
      <header className="flex items-center justify-between gap-3 border-b border-border bg-sidebar px-3 py-2 md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/inbox"
            aria-label="Back to Relay Inbox"
            className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <span className="truncate text-sm font-medium text-foreground">{storeTitle}</span>
        </div>
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open commerce menu"
              className="rounded-full"
            >
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[min(86vw,22rem)] bg-sidebar px-4">
            <SheetHeader className="border-b border-sidebar-border pb-4 text-left">
              <SheetTitle className="flex items-center gap-2.5 text-base">
                <span className="inline-flex size-7 items-center justify-center rounded-lg bg-foreground text-background">
                  <Store className="size-4" />
                </span>
                <span className="truncate">{storeTitle}</span>
              </SheetTitle>
              <SheetDescription className="text-xs">{categorySubtitle}</SheetDescription>
            </SheetHeader>

            <div className="mt-4">
              <SheetClose asChild>
                <Link
                  to="/inbox"
                  className="inline-flex w-full items-center gap-2 rounded-full border border-border px-3.5 py-2 text-xs font-medium text-foreground hover:bg-sidebar-accent"
                >
                  <ArrowLeft className="size-3.5" /> Back to Relay Inbox
                </Link>
              </SheetClose>
            </div>

            <nav className="mt-5 flex flex-col gap-1" aria-label="Commerce mobile navigation">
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
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {count !== null && (
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="mt-6 border-t border-sidebar-border pt-4">
              <SheetClose asChild>
                <Link
                  to="/business"
                  className="flex items-center gap-3 rounded-full px-3.5 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                >
                  <Building2 className="size-4" /> Business profile
                </Link>
              </SheetClose>
            </div>

            <div className="absolute inset-x-4 bottom-5 border-t border-sidebar-border pt-4">
              <p className="truncate px-2 text-xs text-muted-foreground" title={user.email}>
                {user.email}
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 w-full justify-start rounded-full"
                onClick={signOut}
              >
                <LogOut /> Sign out
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </header>

      {/* Desktop Dedicated Commerce Sidebar */}
      <aside
        className={cn(
          "paper hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 transition-[width] duration-200 md:flex",
          collapsed ? "w-[4.5rem]" : "w-60",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2.5 px-1",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          <div className={cn("flex min-w-0 items-center gap-2.5", collapsed ? "hidden" : "")}>
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
              <Store className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{storeTitle}</p>
              <p className="truncate text-[11px] text-muted-foreground">{categorySubtitle}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="shrink-0 rounded-full"
            onClick={() => setCollapsed((v) => !v)}
          >
            <PanelLeft />
          </Button>
        </div>

        <div className="mt-4">
          <Link
            to="/inbox"
            title="Back to Relay Inbox"
            className={cn(
              "flex items-center gap-2.5 rounded-full border border-sidebar-border bg-background/60 px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-sidebar-accent",
              collapsed ? "justify-center px-2" : "",
            )}
          >
            <ArrowLeft className="size-3.5 shrink-0" />
            <span className={collapsed ? "hidden" : ""}>Back to Inbox</span>
          </Link>
        </div>

        <nav className="mt-6 flex flex-col gap-0.5" aria-label="Commerce navigation">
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
                  collapsed ? "justify-center px-2" : "",
                  isActive
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon className="size-4 shrink-0" />
                  <span className={collapsed ? "hidden" : "truncate"}>{item.label}</span>
                </span>
                {!collapsed && count !== null && (
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-2 border-t border-sidebar-border pt-3">
          <Link
            to="/business"
            aria-label="Business settings"
            className={cn(
              "flex items-center gap-3 rounded-full px-3.5 py-2 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground",
              collapsed ? "justify-center px-2" : "",
            )}
          >
            <Building2 className="size-4 shrink-0" />
            <span className={collapsed ? "hidden" : ""}>Business settings</span>
          </Link>

          <div className={collapsed ? "hidden" : "px-2 pt-1"}>
            <p className="truncate text-xs text-muted-foreground" title={user.email}>
              {user.email}
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-1 w-full justify-start rounded-full px-2"
              onClick={signOut}
            >
              <LogOut /> Sign out
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="paper flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-7 sm:px-8">
          <header className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              {pageMeta[activeMenu].title && (
                <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
                  {pageMeta[activeMenu].title}
                </h1>
              )}
              <p
                className={cn(
                  "max-w-xl text-sm text-muted-foreground",
                  pageMeta[activeMenu].title ? "mt-1" : "",
                )}
              >
                {pageMeta[activeMenu].subtitle}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {activeMenu !== "overview" && (
                <div className="relative w-full sm:w-56">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={`Search ${activeMenu}…`}
                    className="h-9 rounded-full pl-8 text-sm"
                  />
                </div>
              )}
              {activeMenu !== "orders" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => {
                    setPresetOrderCustomer(null);
                    setOrderDialogOpen(true);
                  }}
                >
                  <ShoppingBag className="size-3.5" />{" "}
                  {offeringMode === "services" ? "New booking" : "New order"}
                </Button>
              )}
              <Button type="button" size="sm" className="rounded-full" onClick={primaryAction}>
                <Plus className="size-3.5" /> {primaryActionLabel}
              </Button>
            </div>
          </header>

          {/* Loading state */}
          {settingsQuery.isLoading && (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-xl border border-border bg-secondary/40"
                />
              ))}
            </div>
          )}

          {/* OVERVIEW */}
          {!settingsQuery.isLoading && activeMenu === "overview" && (
            <div className="mt-6 space-y-8">
              <div
                className={cn(
                  "grid gap-3 sm:grid-cols-2",
                  offeringMode === "products" ? "lg:grid-cols-4" : "lg:grid-cols-3",
                )}
              >
                {offeringMode === "products" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setMenu("products")}
                      className="cursor-pointer rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-foreground/30"
                    >
                      <p className="text-xs text-muted-foreground">Products</p>
                      <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
                        {productsWithIndex.length}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">Synced with Business</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMenu("inventory")}
                      className="cursor-pointer rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-foreground/30"
                    >
                      <p className="text-xs text-muted-foreground">Stock alerts</p>
                      <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
                        {lowOrOutCount}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                        Across {inventoryRows.length} tracked SKUs
                      </p>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMenu("services")}
                    className="cursor-pointer rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-foreground/30"
                  >
                    <p className="text-xs text-muted-foreground">Services</p>
                    <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
                      {servicesWithIndex.length}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">Synced with Business</p>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setMenu("orders")}
                  className="cursor-pointer rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-foreground/30"
                >
                  <p className="text-xs text-muted-foreground">
                    {offeringMode === "services" ? "Open bookings" : "Open orders"}
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
                    {openOrdersCount}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    {orders.length} total recorded
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMenu("customers")}
                  className="cursor-pointer rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-foreground/30"
                >
                  <p className="text-xs text-muted-foreground">Customers</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
                    {unifiedCustomers.length}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">Synced with WhatsApp chats</p>
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Recent Orders / Bookings */}
                <section className="rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h2 className="text-base font-semibold text-foreground">
                        {offeringMode === "services" ? "Recent bookings" : "Recent orders"}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {offeringMode === "services"
                          ? "Bookings created manually or captured by your AI agent"
                          : "Created manually or captured automatically by your AI agent"}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setMenu("orders")}>
                      View all
                    </Button>
                  </div>
                  {orders.length === 0 ? (
                    <div className="py-10 text-center">
                      <p className="text-sm font-medium text-foreground">
                        {offeringMode === "services" ? "No bookings yet" : "No orders yet"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {offeringMode === "services"
                          ? "Create a booking manually or let your AI agent book clients in WhatsApp."
                          : "Create an order manually or let your AI agent capture orders in WhatsApp."}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-4 rounded-full"
                        onClick={() => setOrderDialogOpen(true)}
                      >
                        <Plus className="size-3.5" />{" "}
                        {offeringMode === "services"
                          ? "Create first booking"
                          : "Create first order"}
                      </Button>
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {orders.slice(0, 5).map((order) => (
                        <div
                          key={order.id}
                          className="flex items-center justify-between gap-3 py-3 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                                {order.orderNumber}
                              </span>
                              <span className="truncate font-medium text-foreground">
                                {order.customerName}
                              </span>
                              {order.source === "ai_agent" && (
                                <span className="text-[11px] text-muted-foreground">
                                  · AI agent
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {order.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-mono text-xs font-semibold tabular-nums text-foreground">
                              {order.total}
                            </p>
                            <span
                              className={cn(
                                "mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium capitalize",
                                ORDER_STATUS_CLASS[order.status],
                              )}
                            >
                              {order.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Right Card: Inventory Watchlist (Products) OR Service Catalog (Services) */}
                {offeringMode === "products" ? (
                  <section className="rounded-xl border border-border bg-card p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                      <div>
                        <h2 className="text-base font-semibold text-foreground">
                          Inventory status
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          Live quantities read by your AI agent when quoting stock
                        </p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => setMenu("inventory")}>
                        Manage stock
                      </Button>
                    </div>
                    {inventoryRows.length === 0 ? (
                      <div className="py-10 text-center">
                        <p className="text-sm font-medium text-foreground">
                          No tracked products yet
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Add products so the AI can check live availability and deduct stock on
                          orders.
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-4 rounded-full"
                          onClick={() => {
                            setEditingProduct(null);
                            setProductDialogOpen(true);
                          }}
                        >
                          <Plus className="size-3.5" /> Add first product
                        </Button>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {inventoryRows.slice(0, 6).map((row) => (
                          <div
                            key={row.rowKey}
                            className="flex items-center justify-between gap-3 py-2.5 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {row.productName}
                                {row.variantName ? ` — ${row.variantName}` : ""}
                              </p>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                {row.price} {row.sku !== "—" ? `· SKU ${row.sku}` : ""}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums",
                                STOCK_BADGE[row.health].className,
                              )}
                            >
                              {row.stock}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                ) : (
                  <section className="rounded-xl border border-border bg-card p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                      <div>
                        <h2 className="text-base font-semibold text-foreground">Service catalog</h2>
                        <p className="text-xs text-muted-foreground">
                          Packages and pricing your AI agent shares with clients on WhatsApp
                        </p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => setMenu("services")}>
                        Manage services
                      </Button>
                    </div>
                    {servicesWithIndex.length === 0 ? (
                      <div className="py-10 text-center">
                        <p className="text-sm font-medium text-foreground">No services added yet</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Add services with prices and durations so the AI can quote and take
                          bookings.
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-4 rounded-full"
                          onClick={() => {
                            setEditingService(null);
                            setServiceDialogOpen(true);
                          }}
                        >
                          <Plus className="size-3.5" /> Add first service
                        </Button>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {servicesWithIndex.slice(0, 6).map(({ item, index }) => (
                          <div
                            key={item.id ?? index}
                            className="flex items-center justify-between gap-3 py-2.5 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">{item.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {item.duration || item.category || "Standard service"}
                              </p>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                              {item.price || "—"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </div>
            </div>
          )}

          {/* PRODUCTS (only when offeringMode === "products") */}
          {!settingsQuery.isLoading && activeMenu === "products" && (
            <div className="mt-6 space-y-5">
              {knowledge?.products.trim() && (
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Product notes found in Business profile
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {knowledge.products}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0 rounded-full"
                    disabled={saving}
                    onClick={() => void handleImportLegacyProducts()}
                  >
                    <Download className="size-3.5" /> Import into catalog
                  </Button>
                </div>
              )}

              {filteredProducts.length === 0 ? (
                <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">
                    {term ? "No matching products" : "No products added yet"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Any products added in Business profile appear here automatically, or add one
                    now.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <Button
                      size="sm"
                      className="rounded-full"
                      onClick={() => {
                        setEditingProduct(null);
                        setProductDialogOpen(true);
                      }}
                    >
                      <Plus className="size-3.5" /> Add product
                    </Button>
                    <Button asChild size="sm" variant="outline" className="rounded-full">
                      <Link to="/business">Open Business profile</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/40 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Product</th>
                        <th className="px-4 py-3 font-medium">SKU / Category</th>
                        <th className="px-4 py-3 font-medium">Price</th>
                        <th className="px-4 py-3 font-medium">Stock</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredProducts.map(({ item, index }) => {
                        const health = stockHealth(item.stock, item.lowStockThreshold ?? 5);
                        return (
                          <tr key={item.id ?? index} className="hover:bg-secondary/25">
                            <td className="px-4 py-3 align-top">
                              <p className="font-medium text-foreground">{item.name}</p>
                              {item.description && (
                                <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-muted-foreground">
                                  {item.description}
                                </p>
                              )}
                              {item.variants.length > 0 && (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  Variants: {item.variants.map((v) => v.name).join(", ")}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                              <span className="font-mono">{item.sku || "—"}</span>
                              {item.category && <span className="block">{item.category}</span>}
                            </td>
                            <td className="px-4 py-3 align-top font-mono text-xs tabular-nums text-foreground">
                              {item.price || "—"}
                            </td>
                            <td className="px-4 py-3 align-top">
                              <span
                                className={cn(
                                  "inline-block rounded border px-2 py-0.5 font-mono text-xs tabular-nums",
                                  STOCK_BADGE[health].className,
                                )}
                              >
                                {item.stock || "Untracked"}
                              </span>
                            </td>
                            <td className="px-4 py-3 align-top text-xs capitalize text-muted-foreground">
                              {item.status ?? "active"}
                            </td>
                            <td className="px-4 py-3 text-right align-top">
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 rounded-full px-3 text-xs"
                                  onClick={() =>
                                    setDetailDrawerItem({
                                      type: "product",
                                      product: item,
                                      index,
                                    })
                                  }
                                >
                                  View detailed
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Edit ${item.name}`}
                                  onClick={() => {
                                    setEditingProduct({ item, index });
                                    setProductDialogOpen(true);
                                  }}
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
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
              )}
            </div>
          )}

          {/* SERVICES (only when offeringMode === "services") */}
          {!settingsQuery.isLoading && activeMenu === "services" && (
            <div className="mt-6 space-y-5">
              {knowledge?.services.trim() && (
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Service notes found in Business profile
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {knowledge.services}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0 rounded-full"
                    disabled={saving}
                    onClick={() => void handleImportLegacyServices()}
                  >
                    <Download className="size-3.5" /> Import services
                  </Button>
                </div>
              )}

              {filteredServices.length === 0 ? (
                <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">
                    {term ? "No matching services" : "No services added yet"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Any services added in Business profile appear here automatically, or add one
                    now.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <Button
                      size="sm"
                      className="rounded-full"
                      onClick={() => {
                        setEditingService(null);
                        setServiceDialogOpen(true);
                      }}
                    >
                      <Plus className="size-3.5" /> Add service
                    </Button>
                    <Button asChild size="sm" variant="outline" className="rounded-full">
                      <Link to="/business">Open Business profile</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/40 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Service</th>
                        <th className="px-4 py-3 font-medium">Duration / Category</th>
                        <th className="px-4 py-3 font-medium">Price</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredServices.map(({ item, index }) => (
                        <tr key={item.id ?? index} className="hover:bg-secondary/25">
                          <td className="px-4 py-3 align-top">
                            <p className="font-medium text-foreground">{item.name}</p>
                            {item.description && (
                              <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-muted-foreground">
                                {item.description}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                            <span>{item.duration || "—"}</span>
                            {item.category && <span className="block">{item.category}</span>}
                          </td>
                          <td className="px-4 py-3 align-top font-mono text-xs tabular-nums text-foreground">
                            {item.price || "—"}
                          </td>
                          <td className="px-4 py-3 align-top text-xs capitalize text-muted-foreground">
                            {item.status ?? "active"}
                          </td>
                          <td className="px-4 py-3 text-right align-top">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 rounded-full px-3 text-xs"
                                onClick={() =>
                                  setDetailDrawerItem({
                                    type: "service",
                                    service: item,
                                    index,
                                  })
                                }
                              >
                                View detailed
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${item.name}`}
                                onClick={() => {
                                  setEditingService({ item, index });
                                  setServiceDialogOpen(true);
                                }}
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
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
              )}
            </div>
          )}

          {/* INVENTORY (only when offeringMode === "products") */}
          {!settingsQuery.isLoading && activeMenu === "inventory" && (
            <div className="mt-6">
              {filteredInventory.length === 0 ? (
                <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">No inventory rows yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Products and variants appear here for quick stock counts and low-stock tracking.
                  </p>
                  <Button
                    size="sm"
                    className="mt-4 rounded-full"
                    onClick={() => {
                      setEditingProduct(null);
                      setProductDialogOpen(true);
                    }}
                  >
                    <Plus className="size-3.5" /> Add product
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/40 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Item / Variant</th>
                        <th className="px-4 py-3 font-medium">SKU</th>
                        <th className="px-4 py-3 font-medium">Price</th>
                        <th className="px-4 py-3 font-medium">Health</th>
                        <th className="px-4 py-3 text-right font-medium">Adjust stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredInventory.map((row) => {
                        const count = parseStockCount(row.stock);
                        return (
                          <tr key={row.rowKey} className="hover:bg-secondary/25">
                            <td className="px-4 py-3">
                              <p className="font-medium text-foreground">{row.productName}</p>
                              {row.variantName && (
                                <p className="text-xs text-muted-foreground">
                                  Variant: {row.variantName}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                              {row.sku}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs tabular-nums text-foreground">
                              {row.price}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  "inline-block rounded border px-2 py-0.5 text-xs font-medium",
                                  STOCK_BADGE[row.health].className,
                                )}
                              >
                                {STOCK_BADGE[row.health].label}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="size-8"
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
                                <span className="min-w-16 text-center font-mono text-xs font-semibold tabular-nums text-foreground">
                                  {row.stock}
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="size-8"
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
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ORDERS */}
          {!settingsQuery.isLoading && activeMenu === "orders" && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", ...ORDER_STATUSES] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setOrderFilter(statusKey)}
                    className={cn(
                      "cursor-pointer rounded-full border px-3 py-1 text-xs capitalize transition-colors",
                      orderFilter === statusKey
                        ? "border-foreground bg-foreground font-medium text-background"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {statusKey}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">
                    {orders.length === 0
                      ? offeringMode === "services"
                        ? "No bookings recorded yet"
                        : "No orders recorded yet"
                      : offeringMode === "services"
                        ? "No matching bookings"
                        : "No matching orders"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {offeringMode === "services"
                      ? "Bookings placed via WhatsApp by your AI agent or created manually appear here."
                      : "Orders placed via WhatsApp by your AI agent or created manually appear here."}
                  </p>
                  <Button
                    size="sm"
                    className="mt-4 rounded-full"
                    onClick={() => {
                      setPresetOrderCustomer(null);
                      setOrderDialogOpen(true);
                    }}
                  >
                    <Plus className="size-3.5" />{" "}
                    {offeringMode === "services" ? "New booking" : "New order"}
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/40 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Order</th>
                        <th className="px-4 py-3 font-medium">Customer</th>
                        <th className="px-4 py-3 font-medium">Items</th>
                        <th className="px-4 py-3 font-medium">Total</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Payment</th>
                        <th className="px-4 py-3 text-right font-medium">Chat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredOrders.map((order: CommerceOrder) => (
                        <tr key={order.id} className="hover:bg-secondary/25">
                          <td className="px-4 py-3 align-top">
                            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                              {order.orderNumber}
                            </span>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {order.source === "ai_agent" ? "AI agent" : "Manual"} ·{" "}
                              {new Date(order.createdAt).toLocaleDateString()}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <p className="font-medium text-foreground">{order.customerName}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {order.customerPhone || "—"}
                            </p>
                            {order.deliveryAddress && (
                              <p className="mt-0.5 max-w-[14rem] truncate text-[11px] text-muted-foreground">
                                {order.deliveryAddress}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top text-xs text-foreground">
                            <ul className="space-y-0.5">
                              {order.items.map((line, i) => (
                                <li key={i}>
                                  <span className="font-mono tabular-nums">{line.quantity}×</span>{" "}
                                  {line.name}
                                  {line.variant ? ` (${line.variant})` : ""}
                                </li>
                              ))}
                            </ul>
                            {order.notes && (
                              <p className="mt-1 max-w-xs text-[11px] text-muted-foreground">
                                {order.notes}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top font-mono text-xs font-semibold tabular-nums text-foreground">
                            {order.total}
                          </td>
                          <td className="px-4 py-3 align-top">
                            <select
                              aria-label={`Order ${order.orderNumber} status`}
                              disabled={saving}
                              value={order.status}
                              onChange={(e) =>
                                void handleOrderStatusChange(
                                  order.id,
                                  e.target.value as OrderStatus,
                                )
                              }
                              className={cn(
                                "h-8 rounded-md border px-2 text-xs font-medium capitalize",
                                ORDER_STATUS_CLASS[order.status],
                              )}
                            >
                              {ORDER_STATUSES.map((s) => (
                                <option key={s} value={s} className="bg-background text-foreground">
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <select
                              aria-label={`Order ${order.orderNumber} payment status`}
                              disabled={saving}
                              value={order.paymentStatus}
                              onChange={(e) =>
                                void handleOrderStatusChange(
                                  order.id,
                                  order.status,
                                  e.target.value as PaymentStatus,
                                )
                              }
                              className="h-8 rounded-md border border-border bg-background px-2 text-xs capitalize text-foreground"
                            >
                              {PAYMENT_STATUSES.map((p) => (
                                <option key={p} value={p}>
                                  {p.replace(/_/g, " ")}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right align-top">
                            {order.conversationId ? (
                              <Button
                                asChild
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2.5 text-xs"
                              >
                                <Link to="/inbox" search={{ chat: order.conversationId }}>
                                  Open <ArrowUpRight className="size-3.5" />
                                </Link>
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* CUSTOMERS */}
          {!settingsQuery.isLoading && activeMenu === "customers" && (
            <div className="mt-6">
              {filteredCustomers.length === 0 ? (
                <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">
                    {term ? "No matching customers" : "No customers yet"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    WhatsApp contacts appear here automatically as messages arrive, or you can add a
                    customer profile manually.
                  </p>
                  <Button
                    size="sm"
                    className="mt-4 rounded-full"
                    onClick={() => {
                      setEditingCustomer(null);
                      setCustomerDialogOpen(true);
                    }}
                  >
                    <Plus className="size-3.5" /> Add customer
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/40 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Customer</th>
                        <th className="px-4 py-3 font-medium">Phone / Email</th>
                        <th className="px-4 py-3 font-medium">Orders</th>
                        <th className="px-4 py-3 font-medium">Spend</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredCustomers.map((customer) => (
                        <tr key={customer.id} className="hover:bg-secondary/25">
                          <td className="px-4 py-3 align-top">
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
                          <td className="px-4 py-3 align-top text-xs">
                            <p className="font-mono text-foreground">{customer.phone}</p>
                            {customer.email && (
                              <p className="text-muted-foreground">{customer.email}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top font-mono text-xs tabular-nums text-foreground">
                            {customer.orderCount}
                          </td>
                          <td className="px-4 py-3 align-top font-mono text-xs font-semibold tabular-nums text-foreground">
                            {customer.totalSpend}
                          </td>
                          <td className="px-4 py-3 text-right align-top">
                            <div className="inline-flex items-center gap-1">
                              {customer.conversationId && (
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 px-2 text-xs"
                                >
                                  <Link to="/inbox" search={{ chat: customer.conversationId }}>
                                    <MessageSquare className="size-3.5" /> Chat
                                  </Link>
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 text-xs"
                                onClick={() => {
                                  setPresetOrderCustomer(customer);
                                  setOrderDialogOpen(true);
                                }}
                              >
                                <Plus className="size-3.5" /> Order
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${customer.name}`}
                                onClick={() => {
                                  setEditingCustomer(customer);
                                  setCustomerDialogOpen(true);
                                }}
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Dialogs */}
      <ProductDialog
        open={productDialogOpen}
        onOpenChange={(open) => {
          setProductDialogOpen(open);
          if (!open) setEditingProduct(null);
        }}
        initial={editingProduct?.item ?? null}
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
        saving={saving}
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
      <Sheet
        open={Boolean(detailDrawerItem)}
        onOpenChange={(open) => {
          if (!open) setDetailDrawerItem(null);
        }}
      >
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="pr-8 text-left">
            <SheetTitle>
              {detailDrawerItem?.type === "product" ? "Product details" : "Service details"}
            </SheetTitle>
            <SheetDescription>
              Complete record synced with your AI agent knowledge base.
            </SheetDescription>
          </SheetHeader>
          {detailDrawerItem?.type === "product" && detailDrawerItem.product && (
            <div className="mt-6 space-y-6 text-sm">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Product name
                </p>
                <p className="font-semibold text-foreground text-base">
                  {detailDrawerItem.product.name}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">Price</p>
                  <p className="mt-1 font-mono text-base font-semibold text-foreground">
                    {detailDrawerItem.product.price || "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">Stock quantity</p>
                  <p className="mt-1 font-mono text-base font-semibold text-foreground">
                    {detailDrawerItem.product.stock || "Untracked"}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">SKU code</p>
                  <p className="mt-1 font-mono text-sm text-foreground">
                    {detailDrawerItem.product.sku || "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">Category</p>
                  <p className="mt-1 text-sm text-foreground">
                    {detailDrawerItem.product.category || "General"}
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Description
                </p>
                <div className="rounded-lg border border-border bg-card p-3.5 text-foreground leading-relaxed">
                  {detailDrawerItem.product.description || "No description provided."}
                </div>
              </div>
              {detailDrawerItem.product.variants.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    Variants ({detailDrawerItem.product.variants.length})
                  </p>
                  <div className="divide-y divide-border rounded-lg border border-border bg-card">
                    {detailDrawerItem.product.variants.map((v, i) => (
                      <div key={i} className="flex items-center justify-between p-3 text-xs">
                        <div>
                          <p className="font-medium text-foreground">{v.name}</p>
                          {v.sku && <p className="font-mono text-muted-foreground">SKU: {v.sku}</p>}
                        </div>
                        <div className="text-right font-mono">
                          <p className="font-semibold text-foreground">
                            {v.price || detailDrawerItem.product?.price || "—"}
                          </p>
                          <p className="text-muted-foreground">
                            Stock: {v.stock || detailDrawerItem.product?.stock || "—"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="pt-2">
                <Button
                  type="button"
                  className="w-full rounded-full"
                  onClick={() => {
                    const item = detailDrawerItem.product;
                    const index = detailDrawerItem.index;
                    setDetailDrawerItem(null);
                    if (item) {
                      setEditingProduct({ item, index });
                      setProductDialogOpen(true);
                    }
                  }}
                >
                  Edit product
                </Button>
              </div>
            </div>
          )}

          {detailDrawerItem?.type === "service" && detailDrawerItem.service && (
            <div className="mt-6 space-y-6 text-sm">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Service name
                </p>
                <p className="font-semibold text-foreground text-base">
                  {detailDrawerItem.service.name}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">Price</p>
                  <p className="mt-1 font-mono text-base font-semibold text-foreground">
                    {detailDrawerItem.service.price || "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">Duration</p>
                  <p className="mt-1 font-mono text-base font-semibold text-foreground">
                    {detailDrawerItem.service.duration || "Standard"}
                  </p>
                </div>
              </div>
              {detailDrawerItem.service.category && (
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">Category</p>
                  <p className="mt-1 text-sm text-foreground">
                    {detailDrawerItem.service.category}
                  </p>
                </div>
              )}
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Description
                </p>
                <div className="rounded-lg border border-border bg-card p-3.5 text-foreground leading-relaxed">
                  {detailDrawerItem.service.description || "No description provided."}
                </div>
              </div>
              <div className="pt-2">
                <Button
                  type="button"
                  className="w-full rounded-full"
                  onClick={() => {
                    const item = detailDrawerItem.service;
                    const index = detailDrawerItem.index;
                    setDetailDrawerItem(null);
                    if (item) {
                      setEditingService({ item, index });
                      setServiceDialogOpen(true);
                    }
                  }}
                >
                  Edit service
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
