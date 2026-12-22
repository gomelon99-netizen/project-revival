import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Globe, Info, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { buildBusinessProfile, saveAgentSettings } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY, agentSettingsQuery } from "@/lib/agent/queries";
import type {
  AgentSettings,
  BusinessContact,
  BusinessFaqEntry,
  BusinessLocation,
  BusinessOpeningHour,
  BusinessProduct,
  BusinessProductVariant,
  BusinessService,
} from "@/lib/agent/types";
import {
  BUSINESS_CATEGORY_OPTIONS,
  isPopulatedProduct,
  isPopulatedService,
  offeringTypeForCategory,
  SERVICE_BUSINESS_CATEGORIES,
} from "@/lib/commerce/catalog";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/_authenticated/business")({
  head: () => ({
    meta: [
      { title: "Business — Relay" },
      { name: "description", content: "Give Relay the facts it needs to represent your business." },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => ({
    settings: await context.queryClient.ensureQueryData(agentSettingsQuery()),
  }),
  component: BusinessPage,
});

type BusinessKey =
  | "business"
  | "website"
  | "contact"
  | "location"
  | "hours"
  | "products"
  | "services"
  | "pricing"
  | "availability"
  | "delivery"
  | "faq"
  | "policies";

const DAYS = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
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
const emptyProduct = (): BusinessProduct => ({
  name: "",
  description: "",
  stock: "",
  price: "",
  variants: [],
});
const emptyService = (): BusinessService => ({ name: "", description: "", price: "" });
const emptyFaq = (): BusinessFaqEntry => ({ question: "", answer: "" });

const fields: {
  key: BusinessKey;
  label: string;
  hint: string;
  rows: number;
  placeholder: string;
}[] = [
  {
    key: "business",
    label: "What the business does",
    hint: "Your story, what you offer, who you serve and what makes you different.",
    rows: 5,
    placeholder: "We are a family-run bakery in...",
  },
  {
    key: "contact",
    label: "Contact details",
    hint: "Phone numbers, email addresses, WhatsApp lines, social handles and who to ask for.",
    rows: 4,
    placeholder: "Call +254... or email hello@example.com",
  },
  {
    key: "location",
    label: "Location and service area",
    hint: "Address, landmarks, delivery radius, countries or cities served.",
    rows: 4,
    placeholder: "Our shop is at... We deliver across...",
  },
  {
    key: "hours",
    label: "Opening hours",
    hint: "Include holidays, booking windows or response expectations.",
    rows: 3,
    placeholder: "Monday–Saturday: 08:00–18:00...",
  },
  {
    key: "products",
    label: "Products",
    hint: "One product per line with sizes, options and anything customers commonly ask.",
    rows: 7,
    placeholder: "Product name — size — short description",
  },
  {
    key: "services",
    label: "Services",
    hint: "Use this for appointments, consulting, repairs, events or other service work.",
    rows: 7,
    placeholder: "Service name — what is included — typical duration",
  },
  {
    key: "pricing",
    label: "Prices and payment",
    hint: "Prices, packages, taxes, deposits, currencies and accepted payment methods.",
    rows: 6,
    placeholder: "Basic package: KSh ...\nPayment: M-Pesa, card...",
  },
  {
    key: "availability",
    label: "Availability and stock",
    hint: "What is in stock, lead times, booking availability or how customers should check.",
    rows: 5,
    placeholder: "Available Monday to Friday...",
  },
  {
    key: "delivery",
    label: "Delivery and fulfilment",
    hint: "Fees, delivery times, pickup, shipping areas, installation or collection details.",
    rows: 5,
    placeholder: "Same-day delivery before...",
  },
  {
    key: "faq",
    label: "Frequently asked questions",
    hint: "Write each question followed by the exact answer you want customers to receive.",
    rows: 8,
    placeholder: "Do you deliver on Sunday?\nYes, ...",
  },
  {
    key: "policies",
    label: "Policies and important rules",
    hint: "Returns, refunds, cancellations, privacy, warranties and anything the AI must not promise.",
    rows: 7,
    placeholder: "Refunds are available within...",
  },
];

const BUSINESS_TABS: { id: string; label: string; keys: readonly BusinessKey[] }[] = [
  { id: "profile", label: "Profile", keys: ["business", "contact", "location", "hours"] },
  {
    id: "offerings",
    label: "Products & services",
    keys: ["products", "services", "pricing", "availability", "delivery"],
  },
  { id: "faq", label: "FAQs & policies", keys: ["faq", "policies"] },
  { id: "website", label: "Website import", keys: [] },
] as const;

function BusinessPage() {
  const loader = Route.useLoaderData();
  const cached = useQuery(agentSettingsQuery());
  const save = useServerFn(saveAgentSettings);
  const buildProfile = useServerFn(buildBusinessProfile);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<AgentSettings>(loader.settings);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [editing, setEditing] = useState(false);
  const [learnMoreOpen, setLearnMoreOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<(typeof BUSINESS_TABS)[number]["id"]>("profile");

  useEffect(() => {
    if (cached.data) setDraft(cached.data);
  }, [cached.data]);

  const dirty = useMemo(
    () =>
      JSON.stringify(draft.knowledge) !==
      JSON.stringify((cached.data ?? loader.settings).knowledge),
    [draft.knowledge, cached.data, loader.settings],
  );

  const setKnowledge = (key: BusinessKey, value: string) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, [key]: value } }));

  const setContacts = (contacts: BusinessContact[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, contacts } }));
  const setLocations = (locations: BusinessLocation[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, locations } }));
  const setOpeningHours = (openingHours: BusinessOpeningHour[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, openingHours } }));
  const setProducts = (productsStructured: BusinessProduct[]) =>
    setDraft((current) => ({
      ...current,
      knowledge: { ...current.knowledge, productsStructured },
    }));
  const setServices = (servicesStructured: BusinessService[]) =>
    setDraft((current) => ({
      ...current,
      knowledge: { ...current.knowledge, servicesStructured },
    }));
  const setFaqEntries = (faqEntries: BusinessFaqEntry[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, faqEntries } }));
  const setFaqParagraphs = (faqParagraphs: string[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, faqParagraphs } }));
  const setPolicyEntries = (policyEntries: string[]) =>
    setDraft((current) => ({ ...current, knowledge: { ...current.knowledge, policyEntries } }));

  const importMarkdown = async (file: File | undefined, kind: "faq" | "policy") => {
    if (!file) return;
    const text = (await file.text()).trim();
    if (!text) return;
    if (kind === "faq") setFaqParagraphs([...draft.knowledge.faqParagraphs, text]);
    else setPolicyEntries([...draft.knowledge.policyEntries, text]);
    toast.success(`${kind === "faq" ? "FAQ" : "Policy"} Markdown imported for review.`);
  };

  const onSave = async () => {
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
    setEditing(false);
    toast.success("Business information saved.");
  };

  const cancelEditing = () => {
    setDraft(cached.data ?? loader.settings);
    setEditing(false);
  };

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
    setActiveTab("profile");
    toast.success("AI-built business profile is ready. Review every tab, then save it.");
  };

  return (
    <div className="paper flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl px-4 pb-36 pt-8 sm:px-8">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Link to="/agent" className="inline-flex items-center gap-1.5 hover:text-foreground">
            <ArrowLeft className="size-4" /> AI agent
          </Link>
          <span>/</span>
          <span>Business</span>
        </div>
        <header className="mt-8 flex max-w-3xl flex-col items-start justify-between gap-4 sm:flex-row sm:gap-6">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
              Business profile
            </p>
            <h1 className="mt-2 text-2xl text-foreground sm:text-3xl">Business profile</h1>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setLearnMoreOpen(true)}>
              <Info /> Learn more
            </Button>
            {editing && (
              <Button type="button" variant="ghost" size="sm" onClick={cancelEditing}>
                <X /> Cancel
              </Button>
            )}
            <Button
              type="button"
              variant={editing ? "outline" : "default"}
              size="sm"
              onClick={() => setEditing(true)}
              disabled={editing}
            >
              {editing ? "Editing" : "Edit profile"}
            </Button>
          </div>
        </header>

        <Sheet open={learnMoreOpen} onOpenChange={setLearnMoreOpen}>
          <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
            <SheetHeader className="pr-8 text-left">
              <SheetTitle>Business profile</SheetTitle>
              <SheetDescription>
                Keep the information your agent can use with customers in one place.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-8 space-y-7 text-sm">
              <section>
                <h2 className="font-medium text-foreground">How it works</h2>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  This information is used when the agent answers customer conversations. Review it
                  regularly so prices, availability and policies stay current.
                </p>
              </section>
              <section>
                <h2 className="font-medium text-foreground">Profile</h2>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  Add your business name, category, description, contacts, locations and opening
                  hours.
                </p>
              </section>
              <section>
                <h2 className="font-medium text-foreground">Products and services</h2>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  Add products with prices, stock and variants, or services with descriptions and
                  prices. Pricing, availability and delivery details can be added alongside them.
                </p>
              </section>
              <section>
                <h2 className="font-medium text-foreground">FAQs and policies</h2>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  Add answers, returns, refunds, cancellations, warranties and other rules the agent
                  should follow.
                </p>
              </section>
              <section>
                <h2 className="font-medium text-foreground">Website import</h2>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  Enter a public website address to draft these fields. Nothing is saved until you
                  review the result and choose Save business details.
                </p>
              </section>
            </div>
          </SheetContent>
        </Sheet>

        <nav
          className="mt-10 overflow-x-auto border-b border-border"
          aria-label="Business sections"
        >
          <div className="flex min-w-max gap-1">
            {BUSINESS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 border-transparent px-4 py-3 text-sm transition-colors hover:text-foreground ${activeTab === tab.id ? "border-primary text-foreground" : "text-muted-foreground"}`}
              >
                {tab.id === "offerings"
                  ? draft.knowledge.offeringType === "products"
                    ? "Products"
                    : "Services"
                  : tab.label}
              </button>
            ))}
          </div>
        </nav>

        {activeTab === "website" && (
          <section className="mt-2 border-b border-border py-8">
            <div className="flex items-start gap-3">
              <Globe className="mt-1 size-5 text-primary" />
              <div className="min-w-0 flex-1">
                <Label htmlFor="business-website">Website</Label>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="business-website"
                    value={draft.knowledge.website}
                    onChange={(e) => setKnowledge("website", e.target.value)}
                    disabled={!editing}
                    placeholder="https://yourbusiness.com"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void importWebsite()}
                    disabled={fetching || !editing}
                    className="shrink-0"
                  >
                    {fetching && <Loader2 className="animate-spin" />} Build profile with AI
                  </Button>
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === "profile" && (
          <section className="mt-2 space-y-10 py-8">
            <div className="space-y-4">
              <div>
                <h2 className="text-lg text-foreground">Business details</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Give your agent a clear name and a simple description of what the business does.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="business-name">Business name</Label>
                  <Input
                    id="business-name"
                    value={draft.knowledge.businessName}
                    disabled={!editing}
                    onChange={(e) =>
                      setDraft((current) => ({
                        ...current,
                        knowledge: { ...current.knowledge, businessName: e.target.value },
                      }))
                    }
                    placeholder="Acme Bakery"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="business-category">Business category</Label>
                  <select
                    id="business-category"
                    value={draft.knowledge.category}
                    disabled={!editing}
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
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Select a category</option>
                    {BUSINESS_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="offering-type">What does the business offer?</Label>
                  <select
                    id="offering-type"
                    value={draft.knowledge.offeringType}
                    disabled={!editing}
                    onChange={(e) =>
                      setDraft((current) => ({
                        ...current,
                        knowledge: {
                          ...current.knowledge,
                          offeringType: e.target.value as "products" | "services",
                        },
                      }))
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="products">Goods / products</option>
                    <option value="services">Services</option>
                  </select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="business-description">Description / what the business does</Label>
                  <Textarea
                    id="business-description"
                    rows={5}
                    value={draft.knowledge.business}
                    disabled={!editing}
                    onChange={(e) => setKnowledge("business", e.target.value)}
                    placeholder="What you sell, who you serve and what makes you different."
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
                <div>
                  <h2 className="text-lg text-foreground">Contact details</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Add every phone number and email customers can use.
                  </p>
                </div>
                {editing && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => setContacts([...draft.knowledge.contacts, emptyContact()])}
                  >
                    <Plus /> Add contact
                  </Button>
                )}
              </div>
              <div className="space-y-3">
                {draft.knowledge.contacts.map((contact, index) => (
                  <div
                    key={index}
                    className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-[1fr_1fr_auto]"
                  >
                    <div className="space-y-2">
                      <Label>Phone number {index + 1}</Label>
                      <Input
                        value={contact.phone}
                        disabled={!editing}
                        onChange={(e) =>
                          setContacts(
                            draft.knowledge.contacts.map((item, i) =>
                              i === index ? { ...item, phone: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="+254 700 000 000"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email {index + 1}</Label>
                      <Input
                        type="email"
                        value={contact.email}
                        disabled={!editing}
                        onChange={(e) =>
                          setContacts(
                            draft.knowledge.contacts.map((item, i) =>
                              i === index ? { ...item, email: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="hello@example.com"
                      />
                    </div>
                    {editing && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="self-end"
                        aria-label="Remove contact"
                        onClick={() =>
                          setContacts(draft.knowledge.contacts.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
                <div>
                  <h2 className="text-lg text-foreground">Locations</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Add each branch, shop or service location with enough detail for a customer to
                    find it.
                  </p>
                </div>
                {editing && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => setLocations([...draft.knowledge.locations, emptyLocation()])}
                  >
                    <Plus /> Add location
                  </Button>
                )}
              </div>
              <div className="space-y-4">
                {draft.knowledge.locations.map((location, index) => (
                  <div
                    key={index}
                    className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2"
                  >
                    <div className="sm:col-span-2 flex items-center justify-between">
                      <p className="text-sm font-medium">Location {index + 1}</p>
                      {editing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Remove location"
                          onClick={() =>
                            setLocations(draft.knowledge.locations.filter((_, i) => i !== index))
                          }
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                    {(["country", "city", "town", "building", "street", "landmark"] as const).map(
                      (key) => (
                        <div className="space-y-2" key={key}>
                          <Label>
                            {key === "building"
                              ? "Building / shop number"
                              : key === "street"
                                ? "Street address"
                                : key === "landmark"
                                  ? "Nearest landmark"
                                  : `${key.charAt(0).toUpperCase()}${key.slice(1)}`}
                          </Label>
                          <Input
                            value={location[key]}
                            disabled={!editing}
                            onChange={(e) =>
                              setLocations(
                                draft.knowledge.locations.map((item, i) =>
                                  i === index ? { ...item, [key]: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder={key === "landmark" ? "Opposite the town hall" : ""}
                          />
                        </div>
                      ),
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h2 className="text-lg text-foreground">Opening hours</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Select the days you are open and set the hours for each day.
                </p>
              </div>
              <div className="space-y-2">
                {DAYS.map(([day, label]) => {
                  const row = draft.knowledge.openingHours.find((item) => item.day === day) ?? {
                    day,
                    enabled: false,
                    open: "09:00",
                    close: "18:00",
                  };
                  return (
                    <div
                      key={day}
                      className="grid grid-cols-2 items-center gap-3 rounded-lg border border-border p-3 sm:grid-cols-[9rem_1fr_8rem_8rem]"
                    >
                      <label className="col-span-2 flex items-center gap-2 text-sm sm:col-span-1">
                        <Checkbox
                          checked={row.enabled}
                          disabled={!editing}
                          onCheckedChange={(checked) =>
                            setOpeningHours(
                              draft.knowledge.openingHours.map((item) =>
                                item.day === day ? { ...item, enabled: checked === true } : item,
                              ),
                            )
                          }
                        />
                        {label}
                      </label>
                      <span className="hidden text-xs text-muted-foreground sm:block">
                        {row.enabled ? "Open" : "Closed"}
                      </span>
                      <Input
                        type="time"
                        value={row.open}
                        disabled={!editing || !row.enabled}
                        onChange={(e) =>
                          setOpeningHours(
                            draft.knowledge.openingHours.map((item) =>
                              item.day === day ? { ...item, open: e.target.value } : item,
                            ),
                          )
                        }
                      />
                      <Input
                        type="time"
                        value={row.close}
                        disabled={!editing || !row.enabled}
                        onChange={(e) =>
                          setOpeningHours(
                            draft.knowledge.openingHours.map((item) =>
                              item.day === day ? { ...item, close: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {activeTab === "offerings" && draft.knowledge.offeringType === "products" && (
          <section className="mt-2 space-y-4 py-8">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
              <div>
                <h2 className="text-lg text-foreground">Products</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add each product with its current stock and price. Variants can have their own
                  stock and price.
                </p>
              </div>
              {editing && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  onClick={() =>
                    setProducts([...draft.knowledge.productsStructured, emptyProduct()])
                  }
                >
                  <Plus /> Add product
                </Button>
              )}
            </div>
            <div className="space-y-4">
              {draft.knowledge.productsStructured.map((product, index) => (
                <div key={index} className="space-y-4 rounded-lg border border-border p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Product {index + 1}</p>
                    {editing && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove product"
                        onClick={() =>
                          setProducts(
                            draft.knowledge.productsStructured.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Product name</Label>
                      <Input
                        value={product.name}
                        disabled={!editing}
                        onChange={(e) =>
                          setProducts(
                            draft.knowledge.productsStructured.map((item, i) =>
                              i === index ? { ...item, name: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Price</Label>
                      <Input
                        value={product.price}
                        disabled={!editing}
                        onChange={(e) =>
                          setProducts(
                            draft.knowledge.productsStructured.map((item, i) =>
                              i === index ? { ...item, price: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="KSh 0"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Available stock</Label>
                      <Input
                        value={product.stock}
                        disabled={!editing}
                        onChange={(e) =>
                          setProducts(
                            draft.knowledge.productsStructured.map((item, i) =>
                              i === index ? { ...item, stock: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="e.g. 12 or made to order"
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label>Description</Label>
                      <Textarea
                        rows={3}
                        value={product.description}
                        disabled={!editing}
                        onChange={(e) =>
                          setProducts(
                            draft.knowledge.productsStructured.map((item, i) =>
                              i === index ? { ...item, description: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-3 rounded-md bg-muted/40 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">Variants</p>
                      {editing && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setProducts(
                              draft.knowledge.productsStructured.map((item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      variants: [
                                        ...item.variants,
                                        { name: "", price: "", stock: "" },
                                      ],
                                    }
                                  : item,
                              ),
                            )
                          }
                        >
                          <Plus /> Add variant
                        </Button>
                      )}
                    </div>
                    {product.variants.map((variant, variantIndex) => (
                      <div
                        key={variantIndex}
                        className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]"
                      >
                        <Input
                          aria-label="Variant name"
                          value={variant.name}
                          disabled={!editing}
                          onChange={(e) =>
                            setProducts(
                              draft.knowledge.productsStructured.map((item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      variants: item.variants.map((v, vi) =>
                                        vi === variantIndex ? { ...v, name: e.target.value } : v,
                                      ),
                                    }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Variant name"
                        />
                        <Input
                          aria-label="Variant price"
                          value={variant.price}
                          disabled={!editing}
                          onChange={(e) =>
                            setProducts(
                              draft.knowledge.productsStructured.map((item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      variants: item.variants.map((v, vi) =>
                                        vi === variantIndex ? { ...v, price: e.target.value } : v,
                                      ),
                                    }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Price"
                        />
                        <Input
                          aria-label="Variant stock"
                          value={variant.stock}
                          disabled={!editing}
                          onChange={(e) =>
                            setProducts(
                              draft.knowledge.productsStructured.map((item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      variants: item.variants.map((v, vi) =>
                                        vi === variantIndex ? { ...v, stock: e.target.value } : v,
                                      ),
                                    }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Stock"
                        />
                        {editing && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Remove variant"
                            onClick={() =>
                              setProducts(
                                draft.knowledge.productsStructured.map((item, i) =>
                                  i === index
                                    ? {
                                        ...item,
                                        variants: item.variants.filter(
                                          (_, vi) => vi !== variantIndex,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "offerings" && draft.knowledge.offeringType === "services" && (
          <section className="mt-2 space-y-4 py-8">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
              <div>
                <h2 className="text-lg text-foreground">Services</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add each service with a clear description and price.
                </p>
              </div>
              {editing && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  onClick={() =>
                    setServices([...draft.knowledge.servicesStructured, emptyService()])
                  }
                >
                  <Plus /> Add service
                </Button>
              )}
            </div>
            <div className="space-y-4">
              {draft.knowledge.servicesStructured.map((service, index) => (
                <div key={index} className="space-y-3 rounded-lg border border-border p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Service {index + 1}</p>
                    {editing && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove service"
                        onClick={() =>
                          setServices(
                            draft.knowledge.servicesStructured.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Service name</Label>
                      <Input
                        value={service.name}
                        disabled={!editing}
                        onChange={(e) =>
                          setServices(
                            draft.knowledge.servicesStructured.map((item, i) =>
                              i === index ? { ...item, name: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Price</Label>
                      <Input
                        value={service.price}
                        disabled={!editing}
                        onChange={(e) =>
                          setServices(
                            draft.knowledge.servicesStructured.map((item, i) =>
                              i === index ? { ...item, price: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label>Description</Label>
                      <Textarea
                        rows={4}
                        value={service.description}
                        disabled={!editing}
                        onChange={(e) =>
                          setServices(
                            draft.knowledge.servicesStructured.map((item, i) =>
                              i === index ? { ...item, description: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "faq" && (
          <section className="mt-2 space-y-10 py-8">
            <div className="space-y-4">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
                <div>
                  <h2 className="text-lg text-foreground">Frequently asked questions</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Add question-and-answer pairs or import a Markdown document for review.
                  </p>
                </div>
                {editing && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => setFaqEntries([...draft.knowledge.faqEntries, emptyFaq()])}
                  >
                    <Plus /> Add question
                  </Button>
                )}
              </div>
              <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">Import FAQ Markdown</p>
                  <p className="text-xs text-muted-foreground">
                    The file is added as editable content and is not saved until you save.
                  </p>
                </div>
                <Input
                  type="file"
                  accept=".md,.markdown,text/markdown"
                  disabled={!editing}
                  onChange={(e) => void importMarkdown(e.target.files?.[0], "faq")}
                  className="w-full sm:max-w-xs"
                />
              </div>
              <div className="space-y-3">
                {draft.knowledge.faqEntries.map((faq, index) => (
                  <div
                    key={index}
                    className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-[1fr_1fr_auto]"
                  >
                    <Input
                      aria-label={`Question ${index + 1}`}
                      value={faq.question}
                      disabled={!editing}
                      onChange={(e) =>
                        setFaqEntries(
                          draft.knowledge.faqEntries.map((item, i) =>
                            i === index ? { ...item, question: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Question"
                    />
                    <Textarea
                      aria-label={`Answer ${index + 1}`}
                      rows={3}
                      value={faq.answer}
                      disabled={!editing}
                      onChange={(e) =>
                        setFaqEntries(
                          draft.knowledge.faqEntries.map((item, i) =>
                            i === index ? { ...item, answer: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Answer"
                    />
                    {editing && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove question"
                        onClick={() =>
                          setFaqEntries(draft.knowledge.faqEntries.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              {draft.knowledge.faqParagraphs.map((paragraph, index) => (
                <div key={index} className="space-y-2">
                  <Label>Imported paragraph {index + 1}</Label>
                  <Textarea
                    rows={6}
                    value={paragraph}
                    disabled={!editing}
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
            </div>
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg text-foreground">Policies</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Add policies one by one or keep longer policy paragraphs together.
                  </p>
                </div>
                {editing && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPolicyEntries([...draft.knowledge.policyEntries, ""])}
                  >
                    <Plus /> Add policy
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-border p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">Import policy Markdown</p>
                  <p className="text-xs text-muted-foreground">
                    Imported text remains editable for review.
                  </p>
                </div>
                <Input
                  type="file"
                  accept=".md,.markdown,text/markdown"
                  disabled={!editing}
                  onChange={(e) => void importMarkdown(e.target.files?.[0], "policy")}
                  className="max-w-xs"
                />
              </div>
              <div className="space-y-3">
                {draft.knowledge.policyEntries.map((policy, index) => (
                  <div key={index} className="flex gap-2">
                    <Textarea
                      rows={5}
                      value={policy}
                      disabled={!editing}
                      onChange={(e) =>
                        setPolicyEntries(
                          draft.knowledge.policyEntries.map((item, i) =>
                            i === index ? e.target.value : item,
                          ),
                        )
                      }
                      placeholder="Returns are accepted within..."
                    />
                    {editing && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove policy"
                        onClick={() =>
                          setPolicyEntries(
                            draft.knowledge.policyEntries.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        <div className="mt-2 divide-y divide-border">
          {fields
            .filter(
              (field) =>
                activeTab !== "profile" &&
                activeTab !== "offerings" &&
                activeTab !== "faq" &&
                BUSINESS_TABS.find((tab) => tab.id === activeTab)?.keys.includes(field.key),
            )
            .map((field) => (
              <section key={field.key} className="py-8">
                <div className="max-w-2xl">
                  <Label htmlFor={`business-${field.key}`} className="text-base text-foreground">
                    {field.label}
                  </Label>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{field.hint}</p>
                  <Textarea
                    id={`business-${field.key}`}
                    rows={field.rows}
                    maxLength={20000}
                    value={draft.knowledge[field.key]}
                    onChange={(e) => setKnowledge(field.key, e.target.value)}
                    disabled={!editing}
                    placeholder={field.placeholder}
                    className="mt-3 resize-y text-sm leading-relaxed"
                  />
                </div>
              </section>
            ))}
        </div>
      </div>

      {(dirty || saving) && (
        <div className="rise fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 px-4 py-3 backdrop-blur md:pl-64">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">Business details have unsaved changes.</p>
            <Button disabled={saving} onClick={() => void onSave()}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />} Save business details
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
