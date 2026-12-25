import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Briefcase, Check, Loader2, Plus, Store, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveAgentSettings } from "@/lib/agent/functions";
import {
  getMissingSetupSections,
  type MissingSection,
  type MissingSectionId,
} from "@/lib/agent/missing-setup";
import { AGENT_SETTINGS_KEY } from "@/lib/agent/queries";
import {
  TONES,
  TONE_INFO,
  type AgentSettings,
  type BusinessFaqEntry,
  type BusinessProduct,
  type BusinessService,
  type Tone,
} from "@/lib/agent/types";
import {
  BUSINESS_CATEGORY_OPTIONS,
  isPopulatedProduct,
  isPopulatedService,
  offeringTypeForCategory,
  resolveOfferingMode,
} from "@/lib/commerce/catalog";
import { cn } from "@/lib/utils";

const GOODS_CATEGORIES = BUSINESS_CATEGORY_OPTIONS.filter((item) => item.group === "goods");
const SERVICE_CATEGORIES = BUSINESS_CATEGORY_OPTIONS.filter((item) => item.group === "services");
const OTHER_CATEGORIES = BUSINESS_CATEGORY_OPTIONS.filter((item) => item.group === "other");

const emptyProduct = (): BusinessProduct => ({
  name: "",
  description: "",
  stock: "",
  price: "",
  variants: [],
});

const emptyService = (): BusinessService => ({
  name: "",
  description: "",
  price: "",
  duration: "",
});

const emptyFaq = (): BusinessFaqEntry => ({ question: "", answer: "" });

const fieldInputClass =
  "h-8.5 w-full min-w-0 rounded-lg border-input bg-white px-3 text-xs shadow-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground/20 sm:h-9 sm:text-[13px]";

const textareaClass =
  "rounded-lg border-input bg-white text-xs shadow-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground/20 sm:text-[13px]";

function buildSanitizedPayload(draft: AgentSettings): Omit<AgentSettings, "assignmentCursor"> {
  const { assignmentCursor: _cursor, ...rest } = draft;
  void _cursor;

  const cleanMembers = rest.assignment.members.filter((m) => m.name.trim().length > 0);
  const cleanProducts = rest.knowledge.productsStructured.filter(isPopulatedProduct);
  const cleanServices = rest.knowledge.servicesStructured.filter(isPopulatedService);
  const cleanFaqs = rest.knowledge.faqEntries.filter((f) => f.question.trim() || f.answer.trim());
  const cleanPolicies = rest.knowledge.policyEntries.filter((p) => p.trim());

  const finalOfferingType = resolveOfferingMode({
    ...rest.knowledge,
    productsStructured: cleanProducts,
    servicesStructured: cleanServices,
  });

  return {
    ...rest,
    assignment: {
      ...rest.assignment,
      members: cleanMembers,
    },
    knowledge: {
      ...rest.knowledge,
      offeringType: finalOfferingType,
      onboardingCompleted: true,
      welcomeSeen: true,
      productsStructured: cleanProducts.length > 0 ? cleanProducts : [emptyProduct()],
      servicesStructured: cleanServices.length > 0 ? cleanServices : [emptyService()],
      faqEntries: cleanFaqs.length > 0 ? cleanFaqs : [emptyFaq()],
      policyEntries: cleanPolicies.length > 0 ? cleanPolicies : [""],
    },
  };
}

export function CompleteSetupModal({
  initialSettings,
  initialSectionId,
  onClose,
}: {
  initialSettings: AgentSettings;
  initialSectionId?: MissingSectionId | undefined;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveAgentSettings);

  // Snapshot the pending sections when opened so saving a card does not shift indices mid-session.
  const [queue] = useState<MissingSection[]>(() => {
    const missing = getMissingSetupSections(initialSettings);
    if (missing.length > 0) return missing;
    return [
      {
        id: initialSectionId ?? "business_name",
        label: "Business name",
        description: "Tell customers and your assistant who you are.",
        to: "/commerce",
        menu: "profile",
      },
    ];
  });

  const [index, setIndex] = useState<number>(() => {
    if (!initialSectionId) return 0;
    const found = queue.findIndex((s) => s.id === initialSectionId);
    return found >= 0 ? found : 0;
  });

  const [savedIds, setSavedIds] = useState<Set<MissingSectionId>>(() => new Set());
  const [draft, setDraft] = useState<AgentSettings>(() => structuredClone(initialSettings));
  const [sectionError, setSectionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [slidePhase, setSlidePhase] = useState<"idle" | "exiting" | "entering">("idle");
  const transitionTimerRef = useRef<number | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  const currentSection = queue[index]!;
  const remainingCount = queue.filter((item) => !savedIds.has(item.id)).length;

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      window.setTimeout(() => {
        const hasOpenRadixLayer = document.querySelector(
          '[data-state="open"][role="dialog"], [data-state="open"][role="listbox"], [data-state="open"][role="menu"]',
        );
        if (!hasOpenRadixLayer) {
          document.body.style.removeProperty("pointer-events");
          document.body.removeAttribute("data-scroll-locked");
        }
      }, 220);
    };
  }, []);

  const goToIndex = (next: number) => {
    if (next < 0 || next >= queue.length || next === index) return;
    if (transitionTimerRef.current !== null) return;
    setSectionError(null);
    setDirection(next < index ? "back" : "forward");
    setSlidePhase("exiting");
    transitionTimerRef.current = window.setTimeout(() => {
      setIndex(next);
      setSlidePhase("entering");
      scrollBodyRef.current?.scrollTo({ top: 0 });
      transitionTimerRef.current = window.setTimeout(() => {
        setSlidePhase("idle");
        transitionTimerRef.current = null;
      }, 520);
    }, 180);
  };

  const findNextUnsavedIndex = (afterIndex: number, nextSaved: Set<MissingSectionId>): number => {
    for (let i = afterIndex + 1; i < queue.length; i += 1) {
      if (!nextSaved.has(queue[i]!.id)) return i;
    }
    for (let i = 0; i < afterIndex; i += 1) {
      if (!nextSaved.has(queue[i]!.id)) return i;
    }
    return -1;
  };

  const handleSave = async () => {
    setSectionError(null);
    if (currentSection.id === "business_name" && !draft.knowledge.businessName.trim()) {
      setSectionError("Please enter your business name.");
      return;
    }
    if (
      currentSection.id === "business_profile" &&
      !draft.knowledge.category.trim() &&
      !draft.knowledge.business.trim()
    ) {
      setSectionError("Choose a category or add a short description.");
      return;
    }
    if (currentSection.id === "agent_identity" && !draft.personality.name.trim()) {
      setSectionError("Please enter a name for your assistant.");
      return;
    }

    setSaving(true);
    const payload = buildSanitizedPayload(draft);
    const result = await save({ data: payload });
    setSaving(false);

    if (!result.ok) {
      toast.error(
        result.error.startsWith("[")
          ? "Please check your entries — one of the fields needs a valid value."
          : result.error,
      );
      return;
    }

    const nextSaved = new Set(savedIds);
    nextSaved.add(currentSection.id);
    setSavedIds(nextSaved);

    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });

    const nextUnsaved = findNextUnsavedIndex(index, nextSaved);
    if (nextUnsaved >= 0) {
      toast.success(`${currentSection.label} saved.`);
      goToIndex(nextUnsaved);
      return;
    }

    toast.success("All pending sections saved.");
    onClose();
  };

  const products =
    draft.knowledge.productsStructured.length > 0
      ? draft.knowledge.productsStructured
      : [emptyProduct()];
  const services =
    draft.knowledge.servicesStructured.length > 0
      ? draft.knowledge.servicesStructured
      : [emptyService()];
  const faqs = draft.knowledge.faqEntries.length > 0 ? draft.knowledge.faqEntries : [emptyFaq()];

  const offeringType = draft.knowledge.offeringType;
  const hasMoreUnsavedAfterSave = queue.some(
    (item) => item.id !== currentSection.id && !savedIds.has(item.id),
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Complete pending sections"
      className="onb-backdrop-in fixed inset-0 z-[60] flex items-center justify-center bg-black/25 p-2.5 backdrop-blur-[2px] sm:p-6"
    >
      <div className="onb-modal-in font-setup-sans flex max-h-[88dvh] w-full max-w-[54rem] flex-col overflow-hidden rounded-xl border border-border bg-white shadow-[0_20px_60px_-20px_rgba(20,20,19,0.22)] sm:rounded-2xl">
        {/* Clean neutral header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5 sm:px-6 sm:py-3.5">
          <div className="min-w-0">
            <h2 className="font-setup-display truncate text-[13px] font-semibold tracking-[-0.02em] text-foreground sm:text-sm">
              Pending setup
            </h2>
            <p className="font-mono text-[10.5px] text-muted-foreground sm:text-[11px]">
              {remainingCount === 0
                ? "All done"
                : `${remainingCount} ${remainingCount === 1 ? "item" : "items"} left`}
            </p>
          </div>

          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:size-8"
          >
            <X className="size-4" />
          </button>
        </header>

        {/* Two-panel layout: crisp white lime-bordered cards on the left (desktop), clean form on the right */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden sm:grid-cols-[17rem_1fr] md:grid-cols-[18.5rem_1fr]">
          <aside className="hidden overflow-y-auto border-r border-border p-4 sm:flex sm:flex-col sm:gap-2">
            {queue.map((item, idx) => {
              const active = idx === index;
              const done = savedIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-2.5 py-2 text-left transition-colors",
                    active
                      ? "border-lime-500 text-foreground"
                      : done
                        ? "border-lime-400 text-muted-foreground"
                        : "border-lime-300 text-foreground/80 hover:border-lime-400 hover:text-foreground",
                  )}
                >
                  <span className={cn("min-w-0 truncate text-[11.5px]", active && "font-medium")}>
                    {item.label}
                  </span>
                  {done ? (
                    <Check className="size-3.5 shrink-0 text-lime-600" />
                  ) : active ? (
                    <span className="size-1.5 shrink-0 rounded-full bg-lime-500" />
                  ) : null}
                </button>
              );
            })}
          </aside>

          {/* Clean right form area */}
          <div
            ref={scrollBodyRef}
            className="min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
          >
            <div
              key={`${currentSection.id}-${slidePhase === "exiting" ? "out" : "in"}`}
              className={cn(
                "will-change-[transform,opacity,filter]",
                slidePhase === "exiting" &&
                  (direction === "forward" ? "onb-slide-out-forward" : "onb-slide-out-back"),
                slidePhase === "entering" &&
                  (direction === "forward"
                    ? "onb-slide-in-forward onb-stagger"
                    : "onb-slide-in-back onb-stagger"),
              )}
            >
              <div className="mb-3.5">
                <h3 className="font-setup-display text-[13.5px] font-semibold tracking-[-0.015em] text-foreground sm:text-[15px]">
                  {currentSection.label}
                </h3>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground sm:text-xs">
                  {currentSection.description}
                </p>
              </div>

              {currentSection.id === "business_name" && (
                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="cs-business-name" className="text-xs font-medium">
                      Business name
                    </Label>
                    <Input
                      id="cs-business-name"
                      autoFocus
                      value={draft.knowledge.businessName}
                      onChange={(e) => {
                        setSectionError(null);
                        setDraft((prev) => ({
                          ...prev,
                          knowledge: { ...prev.knowledge, businessName: e.target.value },
                        }));
                      }}
                      placeholder="e.g. Oak & Linen"
                      className={fieldInputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="cs-website" className="text-xs font-medium">
                        Website URL
                      </Label>
                      <span className="text-[11px] text-muted-foreground">Optional</span>
                    </div>
                    <Input
                      id="cs-website"
                      value={draft.knowledge.website}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          knowledge: { ...prev.knowledge, website: e.target.value },
                        }))
                      }
                      placeholder="e.g. example.com"
                      className={fieldInputClass}
                    />
                  </div>
                </div>
              )}

              {currentSection.id === "business_profile" && (
                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="cs-category" className="text-xs font-medium">
                      Business category
                    </Label>
                    <Select
                      value={draft.knowledge.category || undefined}
                      onValueChange={(value) => {
                        setSectionError(null);
                        const mapped = offeringTypeForCategory(value);
                        setDraft((prev) => ({
                          ...prev,
                          knowledge: {
                            ...prev.knowledge,
                            category: value,
                            ...(mapped ? { offeringType: mapped } : {}),
                          },
                        }));
                      }}
                    >
                      <SelectTrigger
                        id="cs-category"
                        className="h-8.5 w-full rounded-lg border-input bg-white text-xs shadow-none sm:h-9 sm:text-[13px]"
                      >
                        <SelectValue placeholder="Choose a category" />
                      </SelectTrigger>
                      <SelectContent>
                        {GOODS_CATEGORIES.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                        {SERVICE_CATEGORIES.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                        {OTHER_CATEGORIES.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cs-description" className="text-xs font-medium">
                      Business description
                    </Label>
                    <Textarea
                      id="cs-description"
                      rows={3}
                      value={draft.knowledge.business}
                      onChange={(e) => {
                        setSectionError(null);
                        setDraft((prev) => ({
                          ...prev,
                          knowledge: { ...prev.knowledge, business: e.target.value },
                        }));
                      }}
                      placeholder="Briefly describe what you sell, who you serve, and what makes you stand out."
                      className={textareaClass}
                    />
                  </div>
                </div>
              )}

              {currentSection.id === "catalog" && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          knowledge: { ...prev.knowledge, offeringType: "products" },
                        }))
                      }
                      className={cn(
                        "flex cursor-pointer items-center justify-center gap-2 rounded-lg border bg-white px-3 py-1.5 text-xs transition-colors sm:text-[13px]",
                        offeringType === "products"
                          ? "border-lime-500 font-medium text-foreground"
                          : "border-lime-300 text-muted-foreground hover:border-lime-400 hover:text-foreground",
                      )}
                    >
                      <Store className="size-3.5" />
                      Products
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          knowledge: { ...prev.knowledge, offeringType: "services" },
                        }))
                      }
                      className={cn(
                        "flex cursor-pointer items-center justify-center gap-2 rounded-lg border bg-white px-3 py-1.5 text-xs transition-colors sm:text-[13px]",
                        offeringType === "services"
                          ? "border-lime-500 font-medium text-foreground"
                          : "border-lime-300 text-muted-foreground hover:border-lime-400 hover:text-foreground",
                      )}
                    >
                      <Briefcase className="size-3.5" />
                      Services
                    </button>
                  </div>

                  {offeringType === "products" ? (
                    <div className="space-y-2.5">
                      {products.map((item, idx) => (
                        <div
                          key={idx}
                          className="space-y-2 rounded-lg border border-lime-400 bg-white p-3"
                        >
                          <div className="flex items-center gap-2">
                            <Input
                              value={item.name}
                              onChange={(e) =>
                                setDraft((prev) => {
                                  const next = [...products];
                                  next[idx] = { ...next[idx]!, name: e.target.value };
                                  return {
                                    ...prev,
                                    knowledge: { ...prev.knowledge, productsStructured: next },
                                  };
                                })
                              }
                              placeholder="Product name"
                              className="h-8.5 bg-white text-xs shadow-none sm:text-[13px]"
                            />
                            {products.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                                aria-label="Remove product"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    knowledge: {
                                      ...prev.knowledge,
                                      productsStructured: products.filter((_, i) => i !== idx),
                                    },
                                  }))
                                }
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              value={item.price}
                              onChange={(e) =>
                                setDraft((prev) => {
                                  const next = [...products];
                                  next[idx] = { ...next[idx]!, price: e.target.value };
                                  return {
                                    ...prev,
                                    knowledge: { ...prev.knowledge, productsStructured: next },
                                  };
                                })
                              }
                              placeholder="Price"
                              className="h-8.5 bg-white text-xs shadow-none sm:text-[13px]"
                            />
                            <Input
                              value={item.stock}
                              onChange={(e) =>
                                setDraft((prev) => {
                                  const next = [...products];
                                  next[idx] = { ...next[idx]!, stock: e.target.value };
                                  return {
                                    ...prev,
                                    knowledge: { ...prev.knowledge, productsStructured: next },
                                  };
                                })
                              }
                              placeholder="Stock (optional)"
                              className="h-8.5 bg-white text-xs shadow-none sm:text-[13px]"
                            />
                          </div>
                        </div>
                      ))}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-lg text-xs"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            knowledge: {
                              ...prev.knowledge,
                              productsStructured: [...products, emptyProduct()],
                            },
                          }))
                        }
                      >
                        <Plus className="mr-1.5 size-3.5" />
                        Add product
                      </Button>

                      <div className="space-y-1.5 pt-1">
                        <Label htmlFor="cs-delivery" className="text-xs font-medium">
                          Delivery &amp; pickup notes
                        </Label>
                        <Textarea
                          id="cs-delivery"
                          rows={2}
                          value={draft.knowledge.delivery}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              knowledge: { ...prev.knowledge, delivery: e.target.value },
                            }))
                          }
                          placeholder="e.g. Same-day delivery within Nairobi; pickup available Mon–Sat."
                          className={textareaClass}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {services.map((item, idx) => (
                        <div
                          key={idx}
                          className="space-y-2 rounded-lg border border-lime-400 bg-white p-3"
                        >
                          <div className="flex items-center gap-2">
                            <Input
                              value={item.name}
                              onChange={(e) =>
                                setDraft((prev) => {
                                  const next = [...services];
                                  next[idx] = { ...next[idx]!, name: e.target.value };
                                  return {
                                    ...prev,
                                    knowledge: { ...prev.knowledge, servicesStructured: next },
                                  };
                                })
                              }
                              placeholder="Service name"
                              className="h-8.5 bg-white text-xs shadow-none sm:text-[13px]"
                            />
                            {services.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                                aria-label="Remove service"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    knowledge: {
                                      ...prev.knowledge,
                                      servicesStructured: services.filter((_, i) => i !== idx),
                                    },
                                  }))
                                }
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              value={item.price}
                              onChange={(e) =>
                                setDraft((prev) => {
                                  const next = [...services];
                                  next[idx] = { ...next[idx]!, price: e.target.value };
                                  return {
                                    ...prev,
                                    knowledge: { ...prev.knowledge, servicesStructured: next },
                                  };
                                })
                              }
                              placeholder="Price"
                              className="h-8.5 bg-white text-xs shadow-none sm:text-[13px]"
                            />
                            <Input
                              value={item.duration ?? ""}
                              onChange={(e) =>
                                setDraft((prev) => {
                                  const next = [...services];
                                  next[idx] = { ...next[idx]!, duration: e.target.value };
                                  return {
                                    ...prev,
                                    knowledge: { ...prev.knowledge, servicesStructured: next },
                                  };
                                })
                              }
                              placeholder="Duration (e.g. 45m)"
                              className="h-8.5 bg-white text-xs shadow-none sm:text-[13px]"
                            />
                          </div>
                        </div>
                      ))}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-lg text-xs"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            knowledge: {
                              ...prev.knowledge,
                              servicesStructured: [...services, emptyService()],
                            },
                          }))
                        }
                      >
                        <Plus className="mr-1.5 size-3.5" />
                        Add service
                      </Button>

                      <div className="space-y-1.5 pt-1">
                        <Label htmlFor="cs-availability" className="text-xs font-medium">
                          Booking availability
                        </Label>
                        <Textarea
                          id="cs-availability"
                          rows={2}
                          value={draft.knowledge.availability}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              knowledge: { ...prev.knowledge, availability: e.target.value },
                            }))
                          }
                          placeholder="e.g. Walk-ins welcome Tue–Fri; Saturday appointments require 24h notice."
                          className={textareaClass}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {currentSection.id === "rules" && (
                <div className="space-y-3.5">
                  <div className="space-y-2.5">
                    <Label className="text-xs font-medium">Common questions</Label>
                    {faqs.map((faq, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-lg border border-lime-400 bg-white p-3"
                      >
                        <div className="flex items-center gap-2">
                          <Input
                            value={faq.question}
                            onChange={(e) =>
                              setDraft((prev) => {
                                const next = [...faqs];
                                next[idx] = { ...next[idx]!, question: e.target.value };
                                return {
                                  ...prev,
                                  knowledge: { ...prev.knowledge, faqEntries: next },
                                };
                              })
                            }
                            placeholder="Question"
                            className="h-8.5 bg-white text-xs shadow-none sm:text-[13px]"
                          />
                          {faqs.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                              aria-label="Remove FAQ"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  knowledge: {
                                    ...prev.knowledge,
                                    faqEntries: faqs.filter((_, i) => i !== idx),
                                  },
                                }))
                              }
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                        <Textarea
                          rows={2}
                          value={faq.answer}
                          onChange={(e) =>
                            setDraft((prev) => {
                              const next = [...faqs];
                              next[idx] = { ...next[idx]!, answer: e.target.value };
                              return {
                                ...prev,
                                knowledge: { ...prev.knowledge, faqEntries: next },
                              };
                            })
                          }
                          placeholder="Answer"
                          className={textareaClass}
                        />
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-lg text-xs"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          knowledge: { ...prev.knowledge, faqEntries: [...faqs, emptyFaq()] },
                        }))
                      }
                    >
                      <Plus className="mr-1.5 size-3.5" />
                      Add FAQ
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cs-policies" className="text-xs font-medium">
                      Returns, refunds &amp; policies
                    </Label>
                    <Textarea
                      id="cs-policies"
                      rows={3}
                      value={draft.knowledge.policies}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          knowledge: { ...prev.knowledge, policies: e.target.value },
                        }))
                      }
                      placeholder="e.g. Exchanges within 7 days with receipt. No refunds on custom orders."
                      className={textareaClass}
                    />
                  </div>
                </div>
              )}

              {currentSection.id === "agent_identity" && (
                <div className="space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="cs-agent-name" className="text-xs font-medium">
                        Assistant name
                      </Label>
                      <Input
                        id="cs-agent-name"
                        autoFocus
                        value={draft.personality.name}
                        onChange={(e) => {
                          setSectionError(null);
                          setDraft((prev) => ({
                            ...prev,
                            personality: { ...prev.personality, name: e.target.value },
                          }));
                        }}
                        placeholder="e.g. Maya"
                        className={fieldInputClass}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="cs-agent-role" className="text-xs font-medium">
                        Role
                      </Label>
                      <Input
                        id="cs-agent-role"
                        value={draft.personality.role}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            personality: { ...prev.personality, role: e.target.value },
                          }))
                        }
                        placeholder="e.g. Sales & support assistant"
                        className={fieldInputClass}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cs-agent-tone" className="text-xs font-medium">
                      Tone
                    </Label>
                    <Select
                      value={draft.personality.tone}
                      onValueChange={(value) =>
                        setDraft((prev) => ({
                          ...prev,
                          personality: { ...prev.personality, tone: value as Tone },
                        }))
                      }
                    >
                      <SelectTrigger
                        id="cs-agent-tone"
                        className="h-8.5 w-full rounded-lg border-input bg-white text-xs shadow-none sm:h-9 sm:text-[13px]"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TONES.map((tone) => (
                          <SelectItem key={tone} value={tone}>
                            {TONE_INFO[tone].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cs-greeting" className="text-xs font-medium">
                      First greeting message
                    </Label>
                    <Textarea
                      id="cs-greeting"
                      rows={2}
                      value={draft.greeting.message}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          greeting: { ...prev.greeting, message: e.target.value },
                        }))
                      }
                      placeholder="Hi! Thanks for reaching out. How can I help you today?"
                      className={textareaClass}
                    />
                  </div>
                </div>
              )}

              {sectionError && (
                <p role="alert" className="mt-3 text-xs font-medium text-destructive">
                  {sectionError}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Clean footer — no Skip text */}
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-white px-4 py-2.5 sm:px-6 sm:py-3">
          <div>
            {queue.length > 1 && index > 0 && (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => goToIndex(index - 1)}
                className="h-8.5 rounded-lg px-3.5 text-xs sm:h-9 sm:px-4"
              >
                Previous
              </Button>
            )}
          </div>

          <Button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="h-8.5 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground shadow-none hover:bg-primary/90 sm:h-9 sm:px-5"
          >
            {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
            {hasMoreUnsavedAfterSave ? "Save & next" : "Save & finish"}
          </Button>
        </footer>
      </div>
    </div>
  );
}
