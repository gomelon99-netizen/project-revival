import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Globe, Loader2, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fetchBusinessWebsite, getAgentSettings, saveAgentSettings } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY, agentSettingsQuery } from "@/lib/agent/queries";
import type { AgentSettings } from "@/lib/agent/types";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/_authenticated/business")({
  head: () => ({
    meta: [
      { title: "Business — Relay" },
      { name: "description", content: "Give Relay the facts it needs to represent your business." },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async () => ({ settings: await getAgentSettings() }),
  component: BusinessPage,
});

type BusinessKey = keyof AgentSettings["knowledge"];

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
  const fetchWebsite = useServerFn(fetchBusinessWebsite);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<AgentSettings>(loader.settings);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [websiteText, setWebsiteText] = useState("");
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
    toast.success("Business information saved.");
  };

  const importWebsite = async () => {
    if (!draft.knowledge.website.trim()) {
      toast.error("Add a website address first.");
      return;
    }
    setFetching(true);
    const result = await fetchWebsite({ data: { url: draft.knowledge.website.trim() } });
    setFetching(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setWebsiteText(result.text);
    toast.success("Website details are ready to review. Nothing was saved yet.");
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
        <header className="mt-8 max-w-2xl">
          <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            Business profile
          </p>
          <h1 className="mt-2 text-3xl text-foreground sm:text-4xl">
            Give Relay the real details.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            This is the source of truth your AI uses in customer conversations. Add the facts once,
            and keep them current. Relay will never invent a price, stock level or policy that is
            not here.
          </p>
        </header>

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
                {tab.label}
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
                <p className="mt-1 text-sm text-muted-foreground">
                  Add your website and Relay will extract public text for you to review. It never
                  replaces your saved details automatically.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="business-website"
                    value={draft.knowledge.website}
                    onChange={(e) => setKnowledge("website", e.target.value)}
                    placeholder="https://yourbusiness.com"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void importWebsite()}
                    disabled={fetching}
                    className="shrink-0"
                  >
                    {fetching && <Loader2 className="animate-spin" />} Fetch details
                  </Button>
                </div>
                {websiteText && (
                  <div className="mt-4 space-y-2">
                    <Label htmlFor="website-review">Review extracted text</Label>
                    <Textarea
                      id="website-review"
                      value={websiteText}
                      onChange={(e) => setWebsiteText(e.target.value)}
                      rows={7}
                      className="resize-y text-sm"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setKnowledge("business", websiteText);
                        toast.success(
                          "Website text added to your business overview. Review it, then save.",
                        );
                      }}
                    >
                      Use in business overview
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Copy the accurate parts into the relevant business fields below. This review
                      box is not used by the AI until you save the information into a field.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        <div className="mt-2 divide-y divide-border">
          {fields
            .filter((field) =>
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
