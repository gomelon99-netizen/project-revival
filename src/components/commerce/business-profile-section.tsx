import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { PaymentsDeliveryTab } from "@/components/commerce/payments-delivery-tab";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { buildBusinessProfile, saveAgentSettings } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY } from "@/lib/agent/queries";
import { browserTimeZone } from "@/lib/agent/working-hours";
import type {
  AgentSettings,
  BusinessContact,
  BusinessFaqEntry,
  BusinessLocation,
  BusinessOpeningHour,
  BusinessPaymentMethods,
} from "@/lib/agent/types";
import {
  BUSINESS_CATEGORY_OPTIONS,
  CURRENCY_OPTIONS,
  isPopulatedProduct,
  isPopulatedService,
  offeringTypeForCategory,
  SERVICE_BUSINESS_CATEGORIES,
} from "@/lib/commerce/catalog";
import { cn } from "@/lib/utils";

type ProfileTextKey =
  "business" | "website" | "pricing" | "availability" | "delivery" | "faq" | "policies";

const DAYS = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
] as const;

const TIME_ZONES: string[] = (() => {
  try {
    const zones = (
      Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
    ).supportedValuesOf?.("timeZone");
    return zones ?? [];
  } catch {
    return [];
  }
})();

const LOCATION_FIELDS = [
  ["country", "Country", ""],
  ["city", "City", ""],
  ["town", "Town", ""],
  ["building", "Building / shop number", ""],
  ["street", "Street address", ""],
  ["landmark", "Nearest landmark", "Opposite the town hall"],
] as const;

const emptyContact = (): BusinessContact => ({ phone: "", email: "" });
const emptyLocation = (): BusinessLocation => ({
  country: "",
  city: "",
  town: "",
  building: "",
  street: "",
  landmark: "",
});
const defaultHours = (): BusinessOpeningHour[] =>
  DAYS.map(([day]) => ({ day, enabled: day !== 0, open: "09:00", close: "18:00" }));
const emptyFaq = (): BusinessFaqEntry => ({ question: "", answer: "" });

const PROFILE_TABS = [
  { id: "details", label: "Details & hours" },
  { id: "delivery", label: "Payments & delivery" },
  { id: "faq", label: "FAQs & policies" },
  { id: "website", label: "Website import" },
] as const;

type ProfileTabId = (typeof PROFILE_TABS)[number]["id"];

export interface BusinessProfileActionHandle {
  save: () => void;
  cancel: () => void;
}

function safeHref(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function BusinessProfileSection({
  settings,
  editing,
  onEditingChange,
  onStatusChange,
  actionRef,
}: {
  settings: AgentSettings;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  onStatusChange: (status: { dirty: boolean; saving: boolean }) => void;
  actionRef: MutableRefObject<BusinessProfileActionHandle | null>;
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveAgentSettings);
  const buildProfile = useServerFn(buildBusinessProfile);

  const [draft, setDraft] = useState<AgentSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTabId>("details");
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<ProfileTabId, HTMLButtonElement | null>>>({});
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateTabScrollButtons = useCallback(() => {
    const el = tabListRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  const centerTab = useCallback((id: ProfileTabId) => {
    const container = tabListRef.current;
    const tab = tabRefs.current[id];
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
  }, []);

  const scrollTabsBy = (direction: -1 | 1) => {
    const container = tabListRef.current;
    if (!container) return;
    container.scrollBy({
      left: direction * Math.max(140, Math.round(container.clientWidth * 0.65)),
      behavior: "smooth",
    });
  };

  useEffect(() => {
    updateTabScrollButtons();
    const el = tabListRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateTabScrollButtons);
    observer.observe(el);
    window.addEventListener("resize", updateTabScrollButtons);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateTabScrollButtons);
    };
  }, [updateTabScrollButtons]);

  useEffect(() => {
    centerTab(activeTab);
    const frame = window.requestAnimationFrame(updateTabScrollButtons);
    return () => window.cancelAnimationFrame(frame);
  }, [activeTab, centerTab, updateTabScrollButtons]);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const dirty = useMemo(
    () =>
      JSON.stringify(draft.knowledge) !== JSON.stringify(settings.knowledge) ||
      JSON.stringify(draft.workingHours) !== JSON.stringify(settings.workingHours),
    [draft.knowledge, draft.workingHours, settings.knowledge, settings.workingHours],
  );

  useEffect(() => {
    onStatusChange({ dirty, saving });
  }, [dirty, saving, onStatusChange]);

  const setKnowledge = (key: ProfileTextKey, value: string) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, [key]: value } }));
  const setContacts = (contacts: BusinessContact[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, contacts } }));
  const setLocations = (locations: BusinessLocation[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, locations } }));
  const setOpeningHours = (openingHours: BusinessOpeningHour[]) => {
    const enabledRows = openingHours.filter((row) => row.enabled);
    const firstEnabled = enabledRows[0];
    setDraft((current) => ({
      ...current,
      knowledge: { ...current.knowledge, openingHours },
      workingHours: {
        ...current.workingHours,
        days: enabledRows.map((row) => row.day).sort(),
        start: firstEnabled?.open ?? current.workingHours.start,
        end: firstEnabled?.close ?? current.workingHours.end,
      },
    }));
  };
  const setWorkingHours = (patch: Partial<AgentSettings["workingHours"]>) =>
    setDraft((current) => ({
      ...current,
      workingHours: { ...current.workingHours, ...patch },
    }));
  const setFaqEntries = (faqEntries: BusinessFaqEntry[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, faqEntries } }));
  const setFaqParagraphs = (faqParagraphs: string[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, faqParagraphs } }));
  const setPolicyEntries = (policyEntries: string[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, policyEntries } }));
  const setPaymentMethods = (paymentMethods: BusinessPaymentMethods) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, paymentMethods } }));

  const importMarkdown = async (file: File | undefined, kind: "faq" | "policy") => {
    if (!file) return;
    const text = (await file.text()).trim();
    if (!text) return;
    if (kind === "faq") setFaqParagraphs([...draft.knowledge.faqParagraphs, text]);
    else setPolicyEntries([...draft.knowledge.policyEntries, text]);
    toast.success(`${kind === "faq" ? "FAQ" : "Policy"} Markdown imported for review.`);
  };

  const onSave = useCallback(async () => {
    setSaving(true);
    const { assignmentCursor: _cursor, ...rest } = draft;
    void _cursor;
    const result = await save({ data: rest });
    setSaving(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
    onEditingChange(false);
    toast.success("Business profile saved.");
  }, [draft, onEditingChange, queryClient, save]);

  const cancelEditing = useCallback(() => {
    setDraft(settings);
    onEditingChange(false);
  }, [onEditingChange, settings]);

  useEffect(() => {
    actionRef.current = {
      save: () => void onSave(),
      cancel: cancelEditing,
    };
    return () => {
      actionRef.current = null;
    };
  }, [actionRef, cancelEditing, onSave]);

  const importWebsite = async () => {
    if (!draft.knowledge.website.trim()) {
      toast.error("Add a website address first.");
      return;
    }
    setFetching(true);
    const result = await buildProfile({ data: { url: draft.knowledge.website.trim() } });
    setFetching(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setDraft((current) => ({
      ...current,
      knowledge: {
        ...current.knowledge,
        website: draft.knowledge.website.trim(),
        ...result.profile,
      },
    }));
    setActiveTab("details");
    toast.success("AI-built business profile is ready. Review every tab, then save it.");
  };

  const activeKnowledge = editing ? draft.knowledge : settings.knowledge;
  const activeWorkingHours = editing ? draft.workingHours : settings.workingHours;
  const openingHours =
    activeKnowledge.openingHours.length > 0 ? activeKnowledge.openingHours : defaultHours();

  const populatedFaqs = activeKnowledge.faqEntries.filter(
    (item) => item.question.trim() || item.answer.trim(),
  );
  const populatedParagraphs = activeKnowledge.faqParagraphs.filter((p) => p.trim());
  const populatedPolicies = activeKnowledge.policyEntries.filter((p) => p.trim());

  return (
    <div className="w-full min-w-0 max-w-4xl space-y-5 pb-12 sm:space-y-6 sm:pb-16">
      {/* Sub-navigation carousel (hidden scrollbar, auto-centers active tab) */}
      <nav
        aria-label="Business profile tabs"
        className="relative w-full min-w-0 border-b border-border"
      >
        {canScrollLeft && (
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-background via-background/90 to-transparent pr-4">
            <button
              type="button"
              aria-label="Scroll tabs left"
              onClick={() => scrollTabsBy(-1)}
              className="pointer-events-auto inline-flex size-6 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft className="size-3.5" />
            </button>
          </div>
        )}

        <div
          ref={tabListRef}
          role="tablist"
          onScroll={updateTabScrollButtons}
          className="flex w-full min-w-0 items-center gap-1 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {PROFILE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveTab(tab.id);
                  centerTab(tab.id);
                }}
                className={cn(
                  "shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm",
                  isActive
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {canScrollRight && (
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-background via-background/90 to-transparent pl-4">
            <button
              type="button"
              aria-label="Scroll tabs right"
              onClick={() => scrollTabsBy(1)}
              className="pointer-events-auto inline-flex size-6 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        )}
      </nav>

      {/* Details & hours */}
      {activeTab === "details" && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground sm:text-base">
                Business details
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Your name, category, what you offer, and a clear description of what the business
                does.
              </p>
            </div>

            {editing ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="min-w-0 space-y-1.5 lg:col-span-2">
                  <Label htmlFor="business-name">Business name</Label>
                  <Input
                    id="business-name"
                    value={draft.knowledge.businessName}
                    onChange={(e) =>
                      setDraft((current) => ({
                        ...current,
                        knowledge: { ...current.knowledge, businessName: e.target.value },
                      }))
                    }
                    placeholder="Acme Bakery"
                    className="w-full min-w-0"
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="business-category">Business category</Label>
                  <select
                    id="business-category"
                    value={draft.knowledge.category}
                    onChange={(e) => {
                      const nextCategory = e.target.value;
                      const isServiceCat = SERVICE_BUSINESS_CATEGORIES.has(
                        nextCategory.trim().toLowerCase(),
                      );
                      setDraft((current) => {
                        const hasProducts =
                          current.knowledge.productsStructured.some(isPopulatedProduct) ||
                          Boolean(current.knowledge.products.trim());
                        const hasServices =
                          current.knowledge.servicesStructured.some(isPopulatedService) ||
                          Boolean(current.knowledge.services.trim());
                        let nextOfferingType = current.knowledge.offeringType;
                        const mapped = offeringTypeForCategory(nextCategory);
                        if (isServiceCat && !hasProducts) nextOfferingType = "services";
                        else if (mapped === "products" && !hasServices) {
                          nextOfferingType = "products";
                        }
                        return {
                          ...current,
                          knowledge: {
                            ...current.knowledge,
                            category: nextCategory,
                            offeringType: nextOfferingType,
                          },
                        };
                      });
                    }}
                    className="h-9 w-full min-w-0 max-w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Select a category</option>
                    {BUSINESS_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="offering-type">What does the business offer?</Label>
                  <select
                    id="offering-type"
                    value={draft.knowledge.offeringType}
                    onChange={(e) =>
                      setDraft((current) => ({
                        ...current,
                        knowledge: {
                          ...current.knowledge,
                          offeringType: e.target.value as "products" | "services",
                        },
                      }))
                    }
                    className="h-9 w-full min-w-0 max-w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="products">Goods / products</option>
                    <option value="services">Services</option>
                  </select>
                </div>
                <div className="min-w-0 space-y-1.5 lg:col-span-2">
                  <Label htmlFor="business-currency">Currency</Label>
                  <select
                    id="business-currency"
                    value={draft.knowledge.currency || "USD"}
                    onChange={(e) =>
                      setDraft((current) => ({
                        ...current,
                        knowledge: {
                          ...current.knowledge,
                          currency: e.target.value,
                        },
                      }))
                    }
                    className="h-9 w-full min-w-0 max-w-xs rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {CURRENCY_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-muted-foreground">
                    Used for order totals, profit calculations, and your Revenue dashboard.
                  </p>
                </div>
                <div className="min-w-0 space-y-1.5 lg:col-span-2">
                  <Label htmlFor="business-description">Description</Label>
                  <Textarea
                    id="business-description"
                    rows={4}
                    value={draft.knowledge.business}
                    onChange={(e) => setKnowledge("business", e.target.value)}
                    placeholder="What you sell, who you serve, and what makes you different."
                    className="w-full min-w-0"
                  />
                </div>
              </div>
            ) : (
              <dl className="divide-y divide-border border-y border-border">
                <div className="grid grid-cols-1 gap-1 py-3.5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6">
                  <dt className="text-xs font-medium text-muted-foreground">Business name</dt>
                  <dd className="min-w-0 break-words text-sm text-foreground">
                    {activeKnowledge.businessName.trim() || (
                      <span className="text-muted-foreground">Not set</span>
                    )}
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-1 py-3.5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6">
                  <dt className="text-xs font-medium text-muted-foreground">Business category</dt>
                  <dd className="min-w-0 break-words text-sm text-foreground">
                    {activeKnowledge.category.trim() || (
                      <span className="text-muted-foreground">Not set</span>
                    )}
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-1 py-3.5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6">
                  <dt className="text-xs font-medium text-muted-foreground">Offering type</dt>
                  <dd className="min-w-0 text-sm text-foreground">
                    {activeKnowledge.offeringType === "services" ? "Services" : "Goods / products"}
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-1 py-3.5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6">
                  <dt className="text-xs font-medium text-muted-foreground">Currency</dt>
                  <dd className="min-w-0 text-sm text-foreground">
                    {CURRENCY_OPTIONS.find(
                      (opt) => opt.code === (activeKnowledge.currency || "USD"),
                    )?.label ??
                      (activeKnowledge.currency || "USD")}
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-1 py-3.5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6">
                  <dt className="text-xs font-medium text-muted-foreground">Description</dt>
                  <dd className="min-w-0 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                    {activeKnowledge.business.trim() || (
                      <span className="text-muted-foreground">No description added yet.</span>
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </section>

          <section className="space-y-4 border-t border-border pt-6">
            <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-semibold text-foreground sm:text-base">
                  Contact details
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Phone numbers and emails customers can reach you on.
                </p>
              </div>
              {editing && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 shrink-0 text-xs"
                  onClick={() => setContacts([...draft.knowledge.contacts, emptyContact()])}
                >
                  <Plus className="size-3.5" /> Add contact
                </Button>
              )}
            </div>

            {activeKnowledge.contacts.length === 0 ? (
              <p className="text-xs text-muted-foreground">No contacts added yet.</p>
            ) : editing ? (
              <div className="divide-y divide-border border-y border-border">
                {draft.knowledge.contacts.map((contact, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 gap-3 py-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end"
                  >
                    <div className="flex items-center justify-between lg:hidden">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        Contact {index + 1}
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive"
                        aria-label="Remove contact"
                        onClick={() =>
                          setContacts(draft.knowledge.contacts.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <Label>Phone number {index + 1}</Label>
                      <Input
                        value={contact.phone}
                        onChange={(e) =>
                          setContacts(
                            draft.knowledge.contacts.map((item, i) =>
                              i === index ? { ...item, phone: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="+254 700 000 000"
                        className="w-full min-w-0"
                      />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <Label>Email {index + 1}</Label>
                      <Input
                        type="email"
                        value={contact.email}
                        onChange={(e) =>
                          setContacts(
                            draft.knowledge.contacts.map((item, i) =>
                              i === index ? { ...item, email: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="hello@example.com"
                        className="w-full min-w-0"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="hidden text-muted-foreground hover:text-destructive lg:inline-flex"
                      aria-label="Remove contact"
                      onClick={() =>
                        setContacts(draft.knowledge.contacts.filter((_, i) => i !== index))
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {activeKnowledge.contacts.map((contact, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-2 sm:gap-6"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-muted-foreground">Phone</p>
                      {contact.phone.trim() ? (
                        <a
                          href={`tel:${contact.phone.trim()}`}
                          className="mt-0.5 block break-words text-sm text-foreground hover:underline"
                        >
                          {contact.phone.trim()}
                        </a>
                      ) : (
                        <p className="mt-0.5 text-sm text-muted-foreground">Not set</p>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-muted-foreground">Email</p>
                      {contact.email.trim() ? (
                        <a
                          href={`mailto:${contact.email.trim()}`}
                          className="mt-0.5 block break-words text-sm text-foreground hover:underline"
                        >
                          {contact.email.trim()}
                        </a>
                      ) : (
                        <p className="mt-0.5 text-sm text-muted-foreground">Not set</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4 border-t border-border pt-6">
            <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-semibold text-foreground sm:text-base">Locations</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Branches, shops, or service areas customers ask about.
                </p>
              </div>
              {editing && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 shrink-0 text-xs"
                  onClick={() => setLocations([...draft.knowledge.locations, emptyLocation()])}
                >
                  <Plus className="size-3.5" /> Add location
                </Button>
              )}
            </div>

            {activeKnowledge.locations.length === 0 ? (
              <p className="text-xs text-muted-foreground">No locations added yet.</p>
            ) : editing ? (
              <div className="divide-y divide-border border-y border-border">
                {draft.knowledge.locations.map((location, index) => (
                  <div key={index} className="grid grid-cols-1 gap-3 py-4 lg:grid-cols-2">
                    <div className="flex items-center justify-between gap-2 lg:col-span-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        Location {index + 1}
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label="Remove location"
                        onClick={() =>
                          setLocations(draft.knowledge.locations.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                    {LOCATION_FIELDS.map(([key, label, placeholder]) => (
                      <div className="min-w-0 space-y-1.5" key={key}>
                        <Label>{label}</Label>
                        <Input
                          value={location[key]}
                          onChange={(e) =>
                            setLocations(
                              draft.knowledge.locations.map((item, i) =>
                                i === index ? { ...item, [key]: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder={placeholder}
                          className="w-full min-w-0"
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {activeKnowledge.locations.map((location, index) => {
                  const filled = LOCATION_FIELDS.filter(([key]) => location[key].trim().length > 0);
                  return (
                    <div key={index} className="space-y-2.5 py-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        Location {index + 1}
                      </p>
                      {filled.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No address details added.</p>
                      ) : (
                        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                          {filled.map(([key, label]) => (
                            <div key={key} className="min-w-0">
                              <dt className="text-[11px] font-medium text-muted-foreground">
                                {label}
                              </dt>
                              <dd className="break-words text-sm text-foreground">
                                {location[key].trim()}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4 border-t border-border pt-6">
            <div>
              <h3 className="text-sm font-semibold text-foreground sm:text-base">Opening hours</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {editing
                  ? "Select open days and hours your business operates."
                  : "Days and hours your business operates."}
              </p>
            </div>
            <div className="divide-y divide-border border-y border-border">
              {DAYS.map(([day, label]) => {
                const row = openingHours.find((item) => item.day === day) ?? {
                  day,
                  enabled: false,
                  open: "09:00",
                  close: "18:00",
                };

                if (!editing) {
                  return (
                    <div key={day} className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-sm font-medium text-foreground">{label}</span>
                      {row.enabled ? (
                        <span className="font-mono text-xs tabular-nums text-foreground sm:text-sm">
                          {row.open} – {row.close}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground sm:text-sm">Closed</span>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={day}
                    className="flex flex-col gap-2 py-3 lg:grid lg:grid-cols-[minmax(9rem,1fr)_auto_8.5rem_8.5rem] lg:items-center lg:gap-3 lg:py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 lg:contents">
                      <label className="flex min-w-0 cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
                        <Checkbox
                          checked={row.enabled}
                          onCheckedChange={(checked) =>
                            setOpeningHours(
                              openingHours.map((item) =>
                                item.day === day ? { ...item, enabled: checked === true } : item,
                              ),
                            )
                          }
                        />
                        <span className="truncate">{label}</span>
                      </label>
                      <span className="shrink-0 text-xs text-muted-foreground lg:pr-2">
                        {row.enabled ? "Open" : "Closed"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 lg:contents">
                      <div className="min-w-0 space-y-1 lg:space-y-0">
                        <span className="block text-[11px] text-muted-foreground lg:hidden">
                          From
                        </span>
                        <Input
                          type="time"
                          aria-label={`${label} opening time`}
                          value={row.open}
                          disabled={!row.enabled}
                          onChange={(e) =>
                            setOpeningHours(
                              openingHours.map((item) =>
                                item.day === day ? { ...item, open: e.target.value } : item,
                              ),
                            )
                          }
                          className="h-9 w-full min-w-0 px-2.5 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div className="min-w-0 space-y-1 lg:space-y-0">
                        <span className="block text-[11px] text-muted-foreground lg:hidden">
                          To
                        </span>
                        <Input
                          type="time"
                          aria-label={`${label} closing time`}
                          value={row.close}
                          disabled={!row.enabled}
                          onChange={(e) =>
                            setOpeningHours(
                              openingHours.map((item) =>
                                item.day === day ? { ...item, close: e.target.value } : item,
                              ),
                            )
                          }
                          className="h-9 w-full min-w-0 px-2.5 font-mono text-xs tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="space-y-4 pt-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <Label htmlFor="business-hours-only" className="text-xs font-medium sm:text-sm">
                    Only auto-reply during opening hours
                  </Label>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    When off, the AI agent can reply at any time of day. Outside-hours behavior is
                    configured in AI Agent → Handover.
                  </p>
                </div>
                {editing ? (
                  <Switch
                    id="business-hours-only"
                    checked={draft.workingHours.enabled}
                    onCheckedChange={(checked) => setWorkingHours({ enabled: checked })}
                  />
                ) : (
                  <span className="shrink-0 text-xs font-medium text-foreground sm:text-sm">
                    {activeWorkingHours.enabled ? "Enabled" : "24/7 replies"}
                  </span>
                )}
              </div>

              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <Label htmlFor="business-timezone" className="text-xs font-medium sm:text-sm">
                    Time zone
                  </Label>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Used to evaluate your opening hours schedule.
                  </p>
                </div>
                {editing ? (
                  TIME_ZONES.length > 0 ? (
                    <Select
                      value={draft.workingHours.timezone || "browser"}
                      onValueChange={(value) =>
                        setWorkingHours({ timezone: value === "browser" ? "" : value })
                      }
                    >
                      <SelectTrigger
                        id="business-timezone"
                        className="h-9 w-full min-w-0 text-xs sm:w-64 sm:text-sm"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="browser">
                          Device time zone ({browserTimeZone()})
                        </SelectItem>
                        {TIME_ZONES.map((zone) => (
                          <SelectItem key={zone} value={zone}>
                            {zone.replace(/_/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id="business-timezone"
                      className="h-9 w-full text-xs sm:w-64 sm:text-sm"
                      value={draft.workingHours.timezone}
                      onChange={(e) => setWorkingHours({ timezone: e.target.value })}
                      placeholder="UTC"
                    />
                  )
                ) : (
                  <span className="text-xs font-medium text-foreground sm:text-sm">
                    {(activeWorkingHours.timezone || browserTimeZone()).replace(/_/g, " ")}
                  </span>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Payments & delivery */}
      {activeTab === "delivery" && (
        <PaymentsDeliveryTab
          knowledge={activeKnowledge}
          editing={editing}
          onChangeText={setKnowledge}
          onChangePaymentMethods={setPaymentMethods}
        />
      )}

      {/* FAQs & policies */}
      {activeTab === "faq" && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-semibold text-foreground sm:text-base">
                  Frequently asked questions
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {editing
                    ? "Add question-and-answer pairs or import a Markdown file."
                    : "Common customer questions your AI agent answers."}
                </p>
              </div>
              {editing && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 shrink-0 text-xs"
                  onClick={() => setFaqEntries([...draft.knowledge.faqEntries, emptyFaq()])}
                >
                  <Plus className="size-3.5" /> Add question
                </Button>
              )}
            </div>

            {editing ? (
              <>
                <div className="flex flex-col gap-2.5 border-y border-dashed border-border py-3.5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground">Import FAQ Markdown</p>
                    <p className="text-[11px] text-muted-foreground">
                      Added as editable text for review before saving.
                    </p>
                  </div>
                  <Input
                    type="file"
                    accept=".md,.markdown,text/markdown"
                    onChange={(e) => void importMarkdown(e.target.files?.[0], "faq")}
                    className="h-9 w-full min-w-0 text-xs file:max-w-full file:truncate lg:max-w-xs"
                  />
                </div>
                {draft.knowledge.faqEntries.length > 0 && (
                  <div className="divide-y divide-border border-b border-border">
                    {draft.knowledge.faqEntries.map((faq, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 gap-2.5 py-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] lg:items-start"
                      >
                        <div className="flex items-center justify-between lg:hidden">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                            FAQ {index + 1}
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-destructive"
                            aria-label="Remove question"
                            onClick={() =>
                              setFaqEntries(
                                draft.knowledge.faqEntries.filter((_, i) => i !== index),
                              )
                            }
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                        <Input
                          aria-label={`Question ${index + 1}`}
                          value={faq.question}
                          onChange={(e) =>
                            setFaqEntries(
                              draft.knowledge.faqEntries.map((item, i) =>
                                i === index ? { ...item, question: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Question"
                          className="w-full min-w-0"
                        />
                        <Textarea
                          aria-label={`Answer ${index + 1}`}
                          rows={2}
                          value={faq.answer}
                          onChange={(e) =>
                            setFaqEntries(
                              draft.knowledge.faqEntries.map((item, i) =>
                                i === index ? { ...item, answer: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Answer"
                          className="w-full min-w-0"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="hidden text-muted-foreground hover:text-destructive lg:inline-flex"
                          aria-label="Remove question"
                          onClick={() =>
                            setFaqEntries(draft.knowledge.faqEntries.filter((_, i) => i !== index))
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                {draft.knowledge.faqParagraphs.map((paragraph, index) => (
                  <div key={index} className="space-y-1.5">
                    <Label>Imported paragraph {index + 1}</Label>
                    <Textarea
                      rows={5}
                      value={paragraph}
                      onChange={(e) =>
                        setFaqParagraphs(
                          draft.knowledge.faqParagraphs.map((item, i) =>
                            i === index ? e.target.value : item,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </>
            ) : populatedFaqs.length === 0 && populatedParagraphs.length === 0 ? (
              <p className="text-xs text-muted-foreground">No FAQs added yet.</p>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {populatedFaqs.map((faq, index) => (
                  <div key={index} className="space-y-1 py-3.5">
                    <p className="text-sm font-medium text-foreground">
                      {faq.question.trim() || "Untitled question"}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                      {faq.answer.trim() || "No answer yet."}
                    </p>
                  </div>
                ))}
                {populatedParagraphs.map((paragraph, index) => (
                  <div key={`para-${index}`} className="py-3.5">
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                      {paragraph}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4 border-t border-border pt-6">
            <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-semibold text-foreground sm:text-base">Policies</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Returns, refunds, cancellations, warranties, and rules the AI must respect.
                </p>
              </div>
              {editing && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 shrink-0 text-xs"
                  onClick={() => setPolicyEntries([...draft.knowledge.policyEntries, ""])}
                >
                  <Plus className="size-3.5" /> Add policy
                </Button>
              )}
            </div>

            {editing ? (
              <>
                <div className="flex flex-col gap-2.5 border-y border-dashed border-border py-3.5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground">Import policy Markdown</p>
                    <p className="text-[11px] text-muted-foreground">
                      Imported text stays editable for review.
                    </p>
                  </div>
                  <Input
                    type="file"
                    accept=".md,.markdown,text/markdown"
                    onChange={(e) => void importMarkdown(e.target.files?.[0], "policy")}
                    className="h-9 w-full min-w-0 text-xs file:max-w-full file:truncate lg:max-w-xs"
                  />
                </div>
                <div className="space-y-3">
                  {draft.knowledge.policyEntries.map((policy, index) => (
                    <div key={index} className="flex min-w-0 items-start gap-2">
                      <Textarea
                        rows={4}
                        value={policy}
                        onChange={(e) =>
                          setPolicyEntries(
                            draft.knowledge.policyEntries.map((item, i) =>
                              i === index ? e.target.value : item,
                            ),
                          )
                        }
                        placeholder="Returns are accepted within..."
                        className="min-w-0 flex-1"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label="Remove policy"
                        onClick={() =>
                          setPolicyEntries(
                            draft.knowledge.policyEntries.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </>
            ) : populatedPolicies.length === 0 ? (
              <p className="text-xs text-muted-foreground">No policies added yet.</p>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {populatedPolicies.map((policy, index) => (
                  <p
                    key={index}
                    className="whitespace-pre-wrap break-words py-3.5 text-sm leading-relaxed text-foreground"
                  >
                    {policy}
                  </p>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Website import */}
      {activeTab === "website" && (
        <section className="min-w-0 max-w-2xl space-y-3">
          <div className="flex min-w-0 items-start gap-3">
            <Globe className="mt-0.5 size-5 shrink-0 text-primary-ink" />
            <div className="min-w-0 flex-1 space-y-2">
              {editing ? (
                <>
                  <Label htmlFor="business-website" className="text-sm font-semibold">
                    Import from your website
                  </Label>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Paste a public website address to draft your business profile, hours, FAQs, and
                    policies. Nothing is saved until you review and click Save changes.
                  </p>
                  <div className="flex flex-col gap-2 pt-1 lg:flex-row">
                    <Input
                      id="business-website"
                      value={draft.knowledge.website}
                      onChange={(e) => setKnowledge("website", e.target.value)}
                      placeholder="https://yourbusiness.com"
                      className="w-full min-w-0 flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void importWebsite()}
                      disabled={fetching}
                      className="w-full lg:w-auto lg:shrink-0"
                    >
                      {fetching && <Loader2 className="size-3.5 animate-spin" />}
                      Build profile with AI
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-sm font-semibold text-foreground">Website</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Your public website URL. Click Edit profile to update it or draft your profile
                    automatically from the site.
                  </p>
                  {activeKnowledge.website.trim() ? (
                    <a
                      href={safeHref(activeKnowledge.website)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex max-w-full items-center gap-1.5 break-all text-sm font-medium text-primary-ink underline decoration-primary-ink/40 underline-offset-4 hover:decoration-primary-ink"
                    >
                      <span>{activeKnowledge.website.trim()}</span>
                      <ExternalLink className="size-3.5 shrink-0" />
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground">No website added yet.</p>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {editing && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 rounded-full px-3 text-xs"
            disabled={saving}
            onClick={cancelEditing}
          >
            <X className="size-3.5" /> Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 rounded-full px-3.5 text-xs"
            disabled={!dirty || saving}
            onClick={() => void onSave()}
          >
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            Save changes
          </Button>
        </div>
      )}
    </div>
  );
}
