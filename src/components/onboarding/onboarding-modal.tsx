import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Briefcase,
  Check,
  CheckCircle2,
  Globe,
  Loader2,
  Plus,
  QrCode,
  Smartphone,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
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
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { sendMyWelcomeEmail } from "@/lib/account.functions";
import {
  buildBusinessProfile,
  refineBusinessDescription,
  saveAgentSettings,
} from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY } from "@/lib/agent/queries";
import {
  MODES,
  TONES,
  TONE_INFO,
  type AgentSettings,
  type BusinessFaqEntry,
  type BusinessLocation,
  type BusinessOpeningHour,
  type BusinessProduct,
  type BusinessService,
  type Tone,
} from "@/lib/agent/types";
import { browserTimeZone } from "@/lib/agent/working-hours";
import {
  BUSINESS_CATEGORY_OPTIONS,
  isPopulatedProduct,
  isPopulatedService,
  offeringTypeForCategory,
  parseLegacyProductsText,
  parseLegacyServicesText,
  resolveOfferingMode,
} from "@/lib/commerce/catalog";
import { cn } from "@/lib/utils";

const TOTAL_STEPS = 4;

const GOODS_CATEGORIES = BUSINESS_CATEGORY_OPTIONS.filter((item) => item.group === "goods");
const SERVICE_CATEGORIES = BUSINESS_CATEGORY_OPTIONS.filter((item) => item.group === "services");
const OTHER_CATEGORIES = BUSINESS_CATEGORY_OPTIONS.filter((item) => item.group === "other");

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

const emptyLocation = (): BusinessLocation => ({
  country: "",
  city: "",
  town: "",
  building: "",
  street: "",
  landmark: "",
});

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

function parseFaqPairs(text: string): BusinessFaqEntry[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const entries: BusinessFaqEntry[] = [];
  const lines = trimmed.split(/\r?\n/);
  let currentQ = "";
  let currentA: string[] = [];

  const flush = () => {
    if (currentQ.trim() || currentA.length > 0) {
      entries.push({ question: currentQ.trim(), answer: currentA.join(" ").trim() });
    }
    currentQ = "";
    currentA = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }
    const qMatch = /^(?:q(?:uestion)?[:.-]\s*)(.+)$/i.exec(line);
    const aMatch = /^(?:a(?:nswer)?[:.-]\s*)(.+)$/i.exec(line);
    if (qMatch?.[1]) {
      flush();
      currentQ = qMatch[1];
    } else if (aMatch?.[1]) {
      currentA.push(aMatch[1]);
    } else if (!currentQ && line.endsWith("?")) {
      flush();
      currentQ = line;
    } else if (currentQ) {
      currentA.push(line);
    } else {
      currentQ = line;
    }
  }
  flush();
  return entries.filter((item) => item.question || item.answer);
}

function StepQrImage({ value }: { value: string | null }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!value) {
      setSrc(null);
      return;
    }
    void import("qrcode")
      .then((qrcode) =>
        qrcode.toDataURL(value, { width: 480, margin: 1, errorCorrectionLevel: "L" }),
      )
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div className="mx-auto flex size-44 shrink-0 items-center justify-center rounded-xl border border-border bg-white p-2.5 sm:size-52 sm:p-3">
      {src ? (
        <img src={src} alt="QR code to link WhatsApp" className="size-full" />
      ) : (
        <Loader2 aria-hidden="true" className="size-5 animate-spin text-muted-foreground" />
      )}
    </div>
  );
}

const fieldInputClass =
  "h-9.5 w-full min-w-0 rounded-lg border-input bg-white px-3 text-sm shadow-none focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 sm:h-11 sm:rounded-xl sm:px-3.5";

interface StoredOnboardingDraft {
  step?: number;
  onlineOnly?: boolean;
  importedUrl?: string | null;
  draft?: Partial<AgentSettings>;
}

function onboardingDraftStorageKey(userId?: string): string {
  return `relay:onboarding-draft:v1:${userId || "default"}`;
}

function mergeDraftWithInitial(
  initialSettings: AgentSettings,
  saved?: Partial<AgentSettings>,
): AgentSettings {
  const base = structuredClone(initialSettings);
  const timezone = saved?.workingHours?.timezone || base.workingHours.timezone || browserTimeZone();
  if (!saved) {
    return {
      ...base,
      workingHours: {
        ...base.workingHours,
        timezone,
      },
    };
  }
  return {
    ...base,
    ...saved,
    personality: {
      ...base.personality,
      ...(saved.personality ?? {}),
    },
    workingHours: {
      ...base.workingHours,
      ...(saved.workingHours ?? {}),
      timezone,
    },
    greeting: {
      ...base.greeting,
      ...(saved.greeting ?? {}),
    },
    escalation: {
      ...base.escalation,
      ...(saved.escalation ?? {}),
    },
    assignment: {
      ...base.assignment,
      ...(saved.assignment ?? {}),
    },
    knowledge: {
      ...base.knowledge,
      ...(saved.knowledge ?? {}),
    },
  };
}

function readStoredOnboardingDraft(
  storageKey: string,
  enabled: boolean,
): StoredOnboardingDraft | null {
  if (!enabled || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredOnboardingDraft | null;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function resolveFirstPendingStep(
  settings: AgentSettings,
  draftSettings?: Partial<AgentSettings>,
): number {
  const merged = draftSettings ? mergeDraftWithInitial(settings, draftSettings) : settings;
  const k = merged.knowledge;
  if (!k.businessName.trim()) return 1;
  if (!k.category.trim() || !k.business.trim()) return 2;

  const hasProducts = k.productsStructured.some(isPopulatedProduct) || Boolean(k.products.trim());
  const hasServices = k.servicesStructured.some(isPopulatedService) || Boolean(k.services.trim());
  if (!hasProducts && !hasServices) return 3;

  const hasFaqs =
    k.faqEntries.some((faq) => Boolean(faq.question.trim() || faq.answer.trim())) ||
    Boolean(k.faq.trim());
  const hasPolicies =
    k.policyEntries.some((policy) => Boolean(policy.trim())) || Boolean(k.policies.trim());
  if (!hasFaqs && !hasPolicies) return 4;

  return 1;
}

export function OnboardingModal({
  initialSettings,
  userId,
  required = true,
  welcomeAlreadyShown = false,
  initialStep,
  onClose,
  onComplete,
}: {
  initialSettings: AgentSettings;
  userId?: string | undefined;
  required?: boolean;
  welcomeAlreadyShown?: boolean;
  initialStep?: number | undefined;
  onClose?: () => void;
  onComplete: (result: {
    businessName: string;
    offeringType: "products" | "services";
    skipped?: boolean;
    welcomeEmailSent?: boolean;
  }) => void;
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveAgentSettings);
  const sendWelcomeEmailFn = useServerFn(sendMyWelcomeEmail);
  const buildProfile = useServerFn(buildBusinessProfile);
  const whatsapp = useWhatsApp();
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const storageKey = onboardingDraftStorageKey(userId);
  const initialStoredRef = useRef<StoredOnboardingDraft | null | undefined>(undefined);
  if (initialStoredRef.current === undefined) {
    initialStoredRef.current = readStoredOnboardingDraft(storageKey, true);
  }
  const stored = initialStoredRef.current;

  const [step, setStep] = useState(() => {
    if (typeof initialStep === "number" && initialStep >= 1 && initialStep <= TOTAL_STEPS) {
      return initialStep;
    }
    const effectiveDraft = mergeDraftWithInitial(initialSettings, stored?.draft);
    const savedStep = stored?.step;
    if (
      typeof savedStep === "number" &&
      savedStep >= 1 &&
      savedStep <= TOTAL_STEPS &&
      (savedStep > 1 || !effectiveDraft.knowledge.businessName.trim())
    ) {
      return savedStep;
    }
    return resolveFirstPendingStep(initialSettings, stored?.draft);
  });

  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [slidePhase, setSlidePhase] = useState<"idle" | "exiting" | "entering">("idle");
  const [pendingStep, setPendingStep] = useState<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const contentMeasureRef = useRef<HTMLDivElement>(null);
  const hasMeasuredRef = useRef(false);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  // Smoothly morph the modal body height to fit each step's natural content height.
  useEffect(() => {
    const outer = scrollBodyRef.current;
    const inner = contentMeasureRef.current;
    if (!outer || !inner) return;

    const updateHeight = () => {
      const style = window.getComputedStyle(outer);
      const padY =
        Number.parseFloat(style.paddingTop || "0") + Number.parseFloat(style.paddingBottom || "0");
      const target = Math.ceil(inner.getBoundingClientRect().height + padY);
      const maxAllowed = Math.max(180, Math.round(window.innerHeight * 0.9 - 130));
      outer.style.height = `${Math.min(target, maxAllowed)}px`;
      if (!hasMeasuredRef.current) {
        hasMeasuredRef.current = true;
        window.requestAnimationFrame(() => {
          outer.classList.add(
            "transition-[height]",
            "duration-[420ms]",
            "ease-[cubic-bezier(0.22,1,0.36,1)]",
          );
        });
      }
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(inner);
    window.addEventListener("resize", updateHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateHeight);
    };
  }, [step]);

  const goToStep = (next: number) => {
    if (next < 1 || next > TOTAL_STEPS || next === step) return;
    if (transitionTimerRef.current !== null) return;
    setStepError(null);
    const nextDir: "forward" | "back" = next < step ? "back" : "forward";
    setDirection(nextDir);
    setPendingStep(next);
    setSlidePhase("exiting");
    transitionTimerRef.current = window.setTimeout(() => {
      setStep(next);
      setPendingStep(null);
      setSlidePhase("entering");
      transitionTimerRef.current = window.setTimeout(() => {
        setSlidePhase("idle");
        transitionTimerRef.current = null;
      }, 520);
    }, 200);
  };

  useEffect(() => {
    if (typeof initialStep === "number" && initialStep >= 1 && initialStep <= TOTAL_STEPS) {
      setStep((prev) => {
        if (prev !== initialStep) {
          setDirection(initialStep < prev ? "back" : "forward");
        }
        return initialStep;
      });
    }
  }, [initialStep]);

  const [draft, setDraft] = useState<AgentSettings>(() =>
    mergeDraftWithInitial(initialSettings, stored?.draft),
  );
  const [onlineOnly, setOnlineOnly] = useState(() => stored?.onlineOnly === true);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importModalUrl, setImportModalUrl] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importedUrl, setImportedUrl] = useState<string | null>(() =>
    typeof stored?.importedUrl === "string" ? stored.importedUrl : null,
  );
  const [savingAction, setSavingAction] = useState<"finish" | "skip" | null>(null);
  const saving = savingAction !== null;
  const [startingWa, setStartingWa] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [refiningDesc, setRefiningDesc] = useState(false);
  const refineDesc = useServerFn(refineBusinessDescription);

  useEffect(() => {
    scrollBodyRef.current?.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const payload: StoredOnboardingDraft = {
        step,
        onlineOnly,
        importedUrl,
        draft,
      };
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or privacy mode errors.
    }
  }, [draft, importedUrl, onlineOnly, step, storageKey]);

  const primaryContact = draft.knowledge.contacts[0] ?? { phone: "", email: "" };
  const primaryLocation = draft.knowledge.locations[0] ?? emptyLocation();
  const selectedCategoryOption = BUSINESS_CATEGORY_OPTIONS.find(
    (item) => item.value.toLowerCase() === draft.knowledge.category.trim().toLowerCase(),
  );
  const isFlexibleCategory = selectedCategoryOption?.group === "other";
  const resolvedOffering = resolveOfferingMode(draft.knowledge);

  const canContinue = (() => {
    if (step === 1) return Boolean(draft.knowledge.businessName.trim());
    if (step === 2) return Boolean(draft.knowledge.category.trim());
    if (step === 3) {
      return resolvedOffering === "products"
        ? draft.knowledge.productsStructured.some((item) => Boolean(item.name.trim()))
        : draft.knowledge.servicesStructured.some((item) => Boolean(item.name.trim()));
    }
    if (step === 4) {
      return (
        draft.knowledge.openingHours.some((row) => row.enabled) ||
        draft.knowledge.faqEntries.some((faq) =>
          Boolean(faq.question.trim() || faq.answer.trim()),
        ) ||
        draft.knowledge.policyEntries.some((policy) => Boolean(policy.trim()))
      );
    }
    if (step === 5) return Boolean(draft.personality.name.trim());
    return true;
  })();

  const updateKnowledge = (patch: Partial<AgentSettings["knowledge"]>) =>
    setDraft((prev) => ({ ...prev, knowledge: { ...prev.knowledge, ...patch } }));

  const updatePrimaryContact = (patch: { phone?: string; email?: string }) => {
    const list = draft.knowledge.contacts.length
      ? [...draft.knowledge.contacts]
      : [{ phone: "", email: "" }];
    list[0] = { ...list[0]!, ...patch };
    updateKnowledge({ contacts: list });
  };

  const updatePrimaryLocation = (patch: Partial<BusinessLocation>) => {
    const list = draft.knowledge.locations.length
      ? [...draft.knowledge.locations]
      : [emptyLocation()];
    list[0] = { ...list[0]!, ...patch };
    updateKnowledge({ locations: list });
  };

  const setOpeningHours = (openingHours: BusinessOpeningHour[]) => {
    const enabledRows = openingHours.filter((row) => row.enabled);
    const firstEnabled = enabledRows[0];
    setDraft((prev) => ({
      ...prev,
      knowledge: { ...prev.knowledge, openingHours },
      workingHours: {
        ...prev.workingHours,
        days: enabledRows.map((row) => row.day).sort((a, b) => a - b),
        start: firstEnabled?.open ?? prev.workingHours.start,
        end: firstEnabled?.close ?? prev.workingHours.end,
      },
    }));
  };

  const selectCategory = (category: string) => {
    setStepError(null);
    const derived = offeringTypeForCategory(category);
    const option = BUSINESS_CATEGORY_OPTIONS.find(
      (item) => item.value.toLowerCase() === category.toLowerCase(),
    );
    updateKnowledge({
      category,
      offeringType: derived ?? option?.defaultOfferingType ?? draft.knowledge.offeringType,
    });
  };

  const handleImportWebsite = async () => {
    const rawUrl = importModalUrl.trim();
    if (!rawUrl) {
      setImportError("Enter a website URL to continue.");
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    setImportError(null);
    setImporting(true);
    const result = await buildProfile({ data: { url: normalizedUrl } });
    setImporting(false);
    if (!result.ok) {
      setImportError(result.error);
      return;
    }

    const p = result.profile;
    const matchedCategory = BUSINESS_CATEGORY_OPTIONS.find(
      (opt) => opt.value.toLowerCase() === p.category.trim().toLowerCase(),
    )?.value;
    const parsedProducts = p.products.trim() ? parseLegacyProductsText(p.products) : [];
    const parsedServices = p.services.trim() ? parseLegacyServicesText(p.services) : [];
    const parsedFaqs = p.faq.trim() ? parseFaqPairs(p.faq) : [];
    const fallbackEmail =
      p.email.trim() || (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.exec(p.contact)?.[0] ?? "");
    const fallbackPhone =
      p.phone.trim() || (/(\+?\d[\d\s().-]{6,}\d)/.exec(p.contact)?.[1]?.trim() ?? "");

    setDraft((prev) => {
      const nextCategory = matchedCategory ?? prev.knowledge.category;
      const categoryMode = offeringTypeForCategory(nextCategory);
      const inferredMode: "products" | "services" =
        categoryMode ??
        (parsedServices.length > 0 && parsedProducts.length === 0
          ? "services"
          : parsedProducts.length > 0
            ? "products"
            : prev.knowledge.offeringType);

      const prevContact = prev.knowledge.contacts[0] ?? { phone: "", email: "" };
      const prevLoc = prev.knowledge.locations[0] ?? emptyLocation();
      const nextPolicies = [...prev.knowledge.policyEntries];
      if (p.policies.trim()) {
        nextPolicies[0] = p.policies.trim();
      }

      let derivedHostName = "";
      try {
        derivedHostName = new URL(normalizedUrl).hostname.replace(/^www\./, "").split(".")[0] ?? "";
        if (derivedHostName) {
          derivedHostName = derivedHostName.charAt(0).toUpperCase() + derivedHostName.slice(1);
        }
      } catch {
        derivedHostName = "";
      }

      return {
        ...prev,
        knowledge: {
          ...prev.knowledge,
          website: normalizedUrl,
          businessName:
            p.businessName.trim() || prev.knowledge.businessName.trim() || derivedHostName,
          category: nextCategory,
          offeringType: inferredMode,
          business: p.business || prev.knowledge.business,
          contact: p.contact || prev.knowledge.contact,
          contacts: [
            {
              phone: fallbackPhone || prevContact.phone,
              email: fallbackEmail || prevContact.email,
            },
            ...prev.knowledge.contacts.slice(1),
          ],
          location: p.location || prev.knowledge.location,
          locations: [
            {
              ...prevLoc,
              city: p.city.trim() || prevLoc.city,
              country: p.country.trim() || prevLoc.country,
              street: p.street.trim() || prevLoc.street,
            },
            ...prev.knowledge.locations.slice(1),
          ],
          hours: p.hours || prev.knowledge.hours,
          products: p.products || prev.knowledge.products,
          services: p.services || prev.knowledge.services,
          productsStructured:
            parsedProducts.length > 0 ? parsedProducts : prev.knowledge.productsStructured,
          servicesStructured:
            parsedServices.length > 0 ? parsedServices : prev.knowledge.servicesStructured,
          pricing: p.pricing || prev.knowledge.pricing,
          availability: p.availability || prev.knowledge.availability,
          delivery: p.delivery || prev.knowledge.delivery,
          faq: p.faq || prev.knowledge.faq,
          faqEntries: parsedFaqs.length > 0 ? parsedFaqs : prev.knowledge.faqEntries,
          policies: p.policies || prev.knowledge.policies,
          policyEntries: nextPolicies,
        },
      };
    });

    setStepError(null);
    setImportedUrl(normalizedUrl);
    setImportModalOpen(false);
    toast.success("Website scraped and refined! Your sections have been prefilled.");
  };

  const validateCurrentStep = (): boolean => {
    setStepError(null);
    if (step === 1 && !draft.knowledge.businessName.trim()) {
      setStepError("Please enter your business name to continue.");
      return false;
    }
    if (step === 2 && !draft.knowledge.category.trim()) {
      setStepError("Please choose a business category to continue.");
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (step < TOTAL_STEPS) {
      goToStep(step + 1);
      return;
    }
    void handleFinish();
  };

  const completeOnboarding = async (skipped: boolean) => {
    setStepError(null);
    setSavingAction(skipped ? "skip" : "finish");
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

    const payload: Omit<AgentSettings, "assignmentCursor"> = {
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

    const result = await save({ data: payload });
    if (!result.ok) {
      setSavingAction(null);
      toast.error(
        result.error.startsWith("[")
          ? "Please check your entries — one of the fields needs a valid value."
          : result.error,
      );
      return;
    }

    const shouldSendWelcome =
      !welcomeAlreadyShown &&
      initialSettings.knowledge.welcomeSeen !== true &&
      initialSettings.knowledge.onboardingCompleted !== true;

    let welcomeEmailSent = false;
    if (shouldSendWelcome) {
      const origin = typeof window !== "undefined" ? window.location.origin : undefined;
      const welcomeRes = await sendWelcomeEmailFn({
        data: {
          ...(origin ? { origin } : {}),
          ...(draft.knowledge.businessName.trim()
            ? { businessName: draft.knowledge.businessName.trim() }
            : {}),
        },
      }).catch(() => ({ sent: false, alreadySent: false, error: null }));
      welcomeEmailSent = welcomeRes.sent;
    }

    setSavingAction(null);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage failures.
    }
    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
    onComplete({
      businessName: draft.knowledge.businessName.trim(),
      offeringType: finalOfferingType,
      skipped,
      welcomeEmailSent,
    });
  };

  const handleFinish = () => completeOnboarding(false);
  const handleSkip = () => {
    setStepError(null);
    if (step < TOTAL_STEPS) {
      goToStep(step + 1);
      return;
    }
    void completeOnboarding(true);
  };

  const startWhatsAppLink = async () => {
    setStartingWa(true);
    try {
      await whatsapp.connect();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start the WhatsApp link.");
    } finally {
      setStartingWa(false);
    }
  };

  const waSnapshot = whatsapp.phase === "ready" ? whatsapp.snapshot : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Business setup onboarding"
      className="onb-backdrop-in fixed inset-0 z-[60] flex items-center justify-center bg-black/25 p-2.5 backdrop-blur-[3px] sm:p-6"
    >
      {/* Clean, seamless white floating modal matching the reference design */}
      <div className="onb-modal-in flex max-h-[90dvh] w-full max-w-[62rem] flex-col overflow-hidden rounded-xl bg-white shadow-[0_28px_90px_rgba(15,23,42,0.18)] ring-1 ring-black/5 sm:rounded-2xl">
        {/* Seamless Header: Brand mark left, minimal unlabeled progress bars right */}
        <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3.5 pb-2 sm:px-9 sm:pt-6 sm:pb-2">
          <Logo />

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1 sm:gap-1.5" aria-label="Setup progress">
              {Array.from({ length: TOTAL_STEPS }, (_, idx) => {
                const index = idx + 1;
                const progressStep = pendingStep ?? step;
                const active = index === progressStep;
                const completed = index < progressStep;
                return (
                  <button
                    key={index}
                    type="button"
                    disabled={index > step}
                    aria-label={`Progress ${index}`}
                    onClick={() => {
                      if (index < step) {
                        goToStep(index);
                      }
                    }}
                    className={cn(
                      "h-1 rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      active
                        ? "onb-progress-active w-6 bg-primary sm:w-10"
                        : completed
                          ? "w-3 bg-primary/70 sm:w-5"
                          : "w-3 bg-border sm:w-5",
                      index < step ? "cursor-pointer hover:bg-primary" : "cursor-default",
                    )}
                  />
                );
              })}
            </div>

            {!required && onClose && (
              <button
                type="button"
                aria-label="Close setup guide"
                onClick={onClose}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:size-8"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content smoothly morphing height to each step */}
        <div
          ref={scrollBodyRef}
          className="min-h-0 flex-none overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 sm:px-10 sm:py-6"
        >
          <div ref={contentMeasureRef} className="flex">
            <div
              key={`${step}-${slidePhase === "exiting" ? "out" : "in"}`}
              className={cn(
                "mx-auto w-full will-change-[transform,opacity,filter]",
                slidePhase === "exiting" &&
                  (direction === "forward" ? "onb-slide-out-forward" : "onb-slide-out-back"),
                slidePhase === "entering" &&
                  (direction === "forward"
                    ? "onb-slide-in-forward onb-stagger"
                    : "onb-slide-in-back onb-stagger"),
                step === 1 || step === 2 ? "max-w-md" : "max-w-lg",
              )}
            >
              {/* SCREEN 1: Business name + Website URL (matches screenshot directly) */}
              {step === 1 && (
                <div className="space-y-4 sm:space-y-6">
                  <div className="text-center">
                    <h2 className="font-display text-[1.15rem] font-semibold tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
                      Tell us about your business
                    </h2>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-business-name" className="text-sm font-medium">
                        Business name
                      </Label>
                      <Input
                        id="onb-business-name"
                        value={draft.knowledge.businessName}
                        onChange={(e) => {
                          setStepError(null);
                          updateKnowledge({ businessName: e.target.value });
                        }}
                        placeholder="e.g. Oak & Linen"
                        className={fieldInputClass}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="onb-website" className="text-sm font-medium">
                          Website URL
                        </Label>
                        <span className="text-xs text-muted-foreground">Optional</span>
                      </div>
                      <Input
                        id="onb-website"
                        value={draft.knowledge.website}
                        onChange={(e) => updateKnowledge({ website: e.target.value })}
                        placeholder="e.g. example.com"
                        className={fieldInputClass}
                      />
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <div className="h-px flex-1 bg-border/80" />
                      <span className="text-xs text-muted-foreground">or</span>
                      <div className="h-px flex-1 bg-border/80" />
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setImportModalUrl(draft.knowledge.website);
                        setImportError(null);
                        setImportModalOpen(true);
                      }}
                      className="h-9.5 w-full rounded-lg border-dashed border-input bg-white text-xs font-medium text-foreground shadow-none hover:bg-secondary/40 sm:h-11 sm:rounded-xl sm:text-sm"
                    >
                      Import from website
                    </Button>

                    {importedUrl && (
                      <div className="flex items-center gap-2 rounded-xl bg-primary/8 px-3.5 py-2.5 text-xs font-medium text-primary-ink">
                        <Globe className="size-4 shrink-0" />
                        <span className="truncate">
                          Imported from {importedUrl} — all sections prefilled.
                        </span>
                      </div>
                    )}

                    {stepError && (
                      <p role="alert" className="text-xs font-medium text-destructive">
                        {stepError}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* SCREEN 2: Business Category (sets Goods vs Services dashboard) + Contact & Location */}
              {step === 2 && (
                <div className="space-y-4 sm:space-y-6">
                  <div className="text-center">
                    <h2 className="font-display text-[1.15rem] font-semibold tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
                      What kind of business is{" "}
                      {draft.knowledge.businessName.trim()
                        ? draft.knowledge.businessName.trim()
                        : "this"}
                      ?
                    </h2>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-category" className="text-sm font-medium">
                        Business category
                      </Label>
                      <select
                        id="onb-category"
                        value={draft.knowledge.category}
                        onChange={(e) => selectCategory(e.target.value)}
                        className="h-11 w-full rounded-xl border border-input bg-white px-3.5 text-base text-foreground focus:border-foreground focus:ring-2 focus:ring-foreground/15 focus:outline-none sm:text-sm"
                      >
                        <option value="">Select your business category</option>
                        <optgroup label="Goods & physical products">
                          {GOODS_CATEGORIES.map((cat) => (
                            <option key={cat.value} value={cat.value}>
                              {cat.value}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Services & appointments">
                          {SERVICE_CATEGORIES.map((cat) => (
                            <option key={cat.value} value={cat.value}>
                              {cat.value}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Other">
                          {OTHER_CATEGORIES.map((cat) => (
                            <option key={cat.value} value={cat.value}>
                              {cat.value}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="onb-business-description" className="text-sm font-medium">
                          Business description
                        </Label>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={refiningDesc}
                            onClick={async () => {
                              setRefiningDesc(true);
                              const res = await refineDesc({
                                data: {
                                  businessName: draft.knowledge.businessName,
                                  category: draft.knowledge.category,
                                  currentText: draft.knowledge.business,
                                },
                              });
                              setRefiningDesc(false);
                              if (!res.ok) {
                                toast.error(res.error);
                                return;
                              }
                              updateKnowledge({ business: res.description });
                              toast.success("Business description refined with AI!");
                            }}
                            className="h-7 px-2 text-xs font-medium text-primary-ink hover:bg-primary/5 hover:text-primary-ink"
                          >
                            {refiningDesc ? <Loader2 className="mr-1 size-3 animate-spin" /> : null}
                            Refine with AI
                          </Button>
                          <span className="text-xs text-muted-foreground">Optional</span>
                        </div>
                      </div>
                      <Textarea
                        id="onb-business-description"
                        rows={2}
                        value={draft.knowledge.business}
                        onChange={(e) => updateKnowledge({ business: e.target.value })}
                        placeholder="Briefly describe what your business offers..."
                        className="rounded-xl bg-white text-base sm:text-sm"
                      />
                    </div>

                    {isFlexibleCategory && (
                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">What do you primarily offer?</Label>
                        <div className="grid h-11 grid-cols-2 rounded-xl border border-input bg-secondary/40 p-1">
                          {(
                            [
                              ["products", "Goods & products"],
                              ["services", "Services"],
                            ] as const
                          ).map(([value, label]) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => updateKnowledge({ offeringType: value })}
                              className={cn(
                                "cursor-pointer rounded-lg text-xs font-medium transition-colors",
                                draft.knowledge.offeringType === value
                                  ? "bg-white text-foreground shadow-xs"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {stepError && (
                      <p role="alert" className="text-xs font-medium text-destructive">
                        {stepError}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* SCREEN 3: Offerings (Products or Services) + Pricing & Fulfillment */}
              {step === 3 && (
                <div className="space-y-4 sm:space-y-6">
                  <div className="text-center">
                    <h2 className="font-display text-[1.15rem] font-semibold tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
                      {resolvedOffering === "products"
                        ? "Add your products & delivery"
                        : "Add your services & availability"}
                    </h2>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {resolvedOffering === "products"
                        ? "Add starter products—your dashboard will organize catalog, stock, and orders."
                        : "Add starter services—your dashboard will organize services and bookings."}
                    </p>
                  </div>

                  {resolvedOffering === "products" ? (
                    <div className="space-y-6">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between pb-1">
                          <Label className="text-sm font-medium">Products</Label>
                          <span className="text-xs text-muted-foreground">Add up to 5 items</span>
                        </div>

                        <div className="divide-y divide-border/50">
                          {draft.knowledge.productsStructured.slice(0, 5).map((product, index) => (
                            <div key={index} className="space-y-2 py-3 first:pt-0 last:pb-1">
                              <div className="flex items-center gap-2">
                                <Input
                                  aria-label="Product name"
                                  value={product.name}
                                  onChange={(e) =>
                                    updateKnowledge({
                                      productsStructured: draft.knowledge.productsStructured.map(
                                        (item, i) =>
                                          i === index ? { ...item, name: e.target.value } : item,
                                      ),
                                    })
                                  }
                                  placeholder="Product name"
                                  className="h-10 flex-1 rounded-xl bg-white text-base sm:text-sm"
                                />
                                <Input
                                  aria-label="Price"
                                  value={product.price}
                                  onChange={(e) =>
                                    updateKnowledge({
                                      productsStructured: draft.knowledge.productsStructured.map(
                                        (item, i) =>
                                          i === index ? { ...item, price: e.target.value } : item,
                                      ),
                                    })
                                  }
                                  placeholder="Price ($45)"
                                  className="h-10 w-24 shrink-0 rounded-xl bg-white text-base sm:w-28 sm:text-sm"
                                />
                                <Input
                                  aria-label="Stock"
                                  value={product.stock}
                                  onChange={(e) =>
                                    updateKnowledge({
                                      productsStructured: draft.knowledge.productsStructured.map(
                                        (item, i) =>
                                          i === index ? { ...item, stock: e.target.value } : item,
                                      ),
                                    })
                                  }
                                  placeholder="Stock (20)"
                                  className="h-10 w-24 shrink-0 rounded-xl bg-white text-base sm:w-28 sm:text-sm"
                                />
                                {draft.knowledge.productsStructured.length > 1 && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    aria-label="Remove product"
                                    onClick={() =>
                                      updateKnowledge({
                                        productsStructured:
                                          draft.knowledge.productsStructured.filter(
                                            (_, i) => i !== index,
                                          ),
                                      })
                                    }
                                    className="size-10 shrink-0 rounded-xl p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                )}
                              </div>
                              <Input
                                aria-label="Short description"
                                value={product.description}
                                onChange={(e) =>
                                  updateKnowledge({
                                    productsStructured: draft.knowledge.productsStructured.map(
                                      (item, i) =>
                                        i === index
                                          ? { ...item, description: e.target.value }
                                          : item,
                                    ),
                                  })
                                }
                                placeholder="Short description, sizes, or notes (optional)"
                                className="h-9 rounded-lg border-input/60 bg-secondary/25 px-3 text-xs sm:text-sm focus-visible:bg-white"
                              />
                            </div>
                          ))}
                        </div>

                        {draft.knowledge.productsStructured.length < 5 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              updateKnowledge({
                                productsStructured: [
                                  ...draft.knowledge.productsStructured,
                                  emptyProduct(),
                                ],
                              })
                            }
                            className="mt-1 h-9 w-full rounded-xl border-dashed border-input bg-white/60 text-xs font-medium text-foreground shadow-none hover:bg-secondary/40"
                          >
                            <Plus className="mr-1.5 size-3.5" /> Add another product
                          </Button>
                        )}
                      </div>

                      <div className="space-y-4 border-t border-border/50 pt-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="onb-delivery">Delivery &amp; pickup</Label>
                            <span className="text-xs text-muted-foreground">Optional</span>
                          </div>
                          <Textarea
                            id="onb-delivery"
                            rows={2}
                            value={draft.knowledge.delivery}
                            onChange={(e) => updateKnowledge({ delivery: e.target.value })}
                            placeholder="e.g. Same-day local delivery before 4pm ($8), free over $100."
                            className="rounded-xl bg-white text-base sm:text-sm"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="onb-pricing">Payment methods</Label>
                            <span className="text-xs text-muted-foreground">Optional</span>
                          </div>
                          <Input
                            id="onb-pricing"
                            value={draft.knowledge.pricing}
                            onChange={(e) => updateKnowledge({ pricing: e.target.value })}
                            placeholder="e.g. Card, bank transfer, cash on delivery"
                            className={fieldInputClass}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between pb-1">
                          <Label className="text-sm font-medium">Services</Label>
                          <span className="text-xs text-muted-foreground">Add up to 5 items</span>
                        </div>

                        <div className="divide-y divide-border/50">
                          {draft.knowledge.servicesStructured.slice(0, 5).map((service, index) => (
                            <div key={index} className="space-y-2 py-3 first:pt-0 last:pb-1">
                              <div className="flex items-center gap-2">
                                <Input
                                  aria-label="Service name"
                                  value={service.name}
                                  onChange={(e) =>
                                    updateKnowledge({
                                      servicesStructured: draft.knowledge.servicesStructured.map(
                                        (item, i) =>
                                          i === index ? { ...item, name: e.target.value } : item,
                                      ),
                                    })
                                  }
                                  placeholder="Service name"
                                  className="h-10 flex-1 rounded-xl bg-white text-base sm:text-sm"
                                />
                                <Input
                                  aria-label="Price"
                                  value={service.price}
                                  onChange={(e) =>
                                    updateKnowledge({
                                      servicesStructured: draft.knowledge.servicesStructured.map(
                                        (item, i) =>
                                          i === index ? { ...item, price: e.target.value } : item,
                                      ),
                                    })
                                  }
                                  placeholder="Price ($80)"
                                  className="h-10 w-24 shrink-0 rounded-xl bg-white text-base sm:w-28 sm:text-sm"
                                />
                                <Input
                                  aria-label="Duration"
                                  value={service.duration ?? ""}
                                  onChange={(e) =>
                                    updateKnowledge({
                                      servicesStructured: draft.knowledge.servicesStructured.map(
                                        (item, i) =>
                                          i === index
                                            ? { ...item, duration: e.target.value }
                                            : item,
                                      ),
                                    })
                                  }
                                  placeholder="Duration (45m)"
                                  className="h-10 w-24 shrink-0 rounded-xl bg-white text-base sm:w-28 sm:text-sm"
                                />
                                {draft.knowledge.servicesStructured.length > 1 && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    aria-label="Remove service"
                                    onClick={() =>
                                      updateKnowledge({
                                        servicesStructured:
                                          draft.knowledge.servicesStructured.filter(
                                            (_, i) => i !== index,
                                          ),
                                      })
                                    }
                                    className="size-10 shrink-0 rounded-xl p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                )}
                              </div>
                              <Input
                                aria-label="Short description"
                                value={service.description}
                                onChange={(e) =>
                                  updateKnowledge({
                                    servicesStructured: draft.knowledge.servicesStructured.map(
                                      (item, i) =>
                                        i === index
                                          ? { ...item, description: e.target.value }
                                          : item,
                                    ),
                                  })
                                }
                                placeholder="What is included (optional)"
                                className="h-9 rounded-lg border-input/60 bg-secondary/25 px-3 text-xs sm:text-sm focus-visible:bg-white"
                              />
                            </div>
                          ))}
                        </div>

                        {draft.knowledge.servicesStructured.length < 5 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              updateKnowledge({
                                servicesStructured: [
                                  ...draft.knowledge.servicesStructured,
                                  emptyService(),
                                ],
                              })
                            }
                            className="mt-1 h-9 w-full rounded-xl border-dashed border-input bg-white/60 text-xs font-medium text-foreground shadow-none hover:bg-secondary/40"
                          >
                            <Plus className="mr-1.5 size-3.5" /> Add another service
                          </Button>
                        )}
                      </div>

                      <div className="space-y-4 border-t border-border/50 pt-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="onb-availability">Booking availability</Label>
                            <span className="text-xs text-muted-foreground">Optional</span>
                          </div>
                          <Textarea
                            id="onb-availability"
                            rows={2}
                            value={draft.knowledge.availability}
                            onChange={(e) => updateKnowledge({ availability: e.target.value })}
                            placeholder="e.g. Walk-ins welcome Tue–Fri; Saturday appointments require 24h notice."
                            className="rounded-xl bg-white text-base sm:text-sm"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="onb-svc-pricing">Deposits &amp; payment options</Label>
                            <span className="text-xs text-muted-foreground">Optional</span>
                          </div>
                          <Input
                            id="onb-svc-pricing"
                            value={draft.knowledge.pricing}
                            onChange={(e) => updateKnowledge({ pricing: e.target.value })}
                            placeholder="e.g. 20% deposit to hold slot; card or cash in person"
                            className={fieldInputClass}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SCREEN 4: Hours, FAQs & Policies */}
              {step === 4 && (
                <div className="space-y-4 sm:space-y-6">
                  <div className="text-center">
                    <h2 className="font-display text-[1.15rem] font-semibold tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
                      Hours, FAQs &amp; policies
                    </h2>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      Set when your business is open and the rules your AI must respect.
                    </p>
                  </div>

                  <div className="space-y-5">
                    <div className="space-y-3 rounded-xl border border-border p-3.5 sm:p-4">
                      <div className="flex items-start justify-between gap-3 sm:items-center">
                        <div>
                          <Label htmlFor="onb-wh-enabled" className="text-sm font-medium">
                            Only send automated replies during opening hours
                          </Label>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Outside hours, customers receive your holding message.
                          </p>
                        </div>
                        <Switch
                          id="onb-wh-enabled"
                          checked={draft.workingHours.enabled}
                          onCheckedChange={(checked) =>
                            setDraft((prev) => ({
                              ...prev,
                              workingHours: { ...prev.workingHours, enabled: checked },
                            }))
                          }
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">Time zone</Label>
                        {TIME_ZONES.length > 0 ? (
                          <Select
                            value={draft.workingHours.timezone || browserTimeZone()}
                            onValueChange={(value) =>
                              setDraft((prev) => ({
                                ...prev,
                                workingHours: { ...prev.workingHours, timezone: value },
                              }))
                            }
                          >
                            <SelectTrigger className="h-10 w-full min-w-0 rounded-xl bg-white text-left">
                              <SelectValue className="truncate" />
                            </SelectTrigger>
                            <SelectContent>
                              {TIME_ZONES.map((zone) => (
                                <SelectItem key={zone} value={zone}>
                                  {zone.replace(/_/g, " ")}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            value={draft.workingHours.timezone}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                workingHours: { ...prev.workingHours, timezone: e.target.value },
                              }))
                            }
                            placeholder="UTC"
                            className="h-10 w-full rounded-xl bg-white text-base sm:text-sm"
                          />
                        )}
                      </div>

                      <div className="divide-y divide-border/50 pt-1">
                        {DAYS.map(([day, label]) => {
                          const row = draft.knowledge.openingHours.find(
                            (item) => item.day === day,
                          ) ?? {
                            day,
                            enabled: false,
                            open: "09:00",
                            close: "18:00",
                          };
                          return (
                            <div
                              key={day}
                              className="flex flex-col gap-2 py-2.5 sm:grid sm:grid-cols-[7.5rem_1fr_6.75rem_6.75rem] sm:items-center sm:py-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 sm:contents">
                                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                                  <Checkbox
                                    checked={row.enabled}
                                    onCheckedChange={(checked) =>
                                      setOpeningHours(
                                        draft.knowledge.openingHours.map((item) =>
                                          item.day === day
                                            ? { ...item, enabled: checked === true }
                                            : item,
                                        ),
                                      )
                                    }
                                  />
                                  <span>{label}</span>
                                </label>
                                <span className="text-xs text-muted-foreground">
                                  {row.enabled ? "Open" : "Closed"}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 sm:contents">
                                <Input
                                  type="time"
                                  aria-label={`${label} open time`}
                                  value={row.open}
                                  disabled={!row.enabled}
                                  onChange={(e) =>
                                    setOpeningHours(
                                      draft.knowledge.openingHours.map((item) =>
                                        item.day === day ? { ...item, open: e.target.value } : item,
                                      ),
                                    )
                                  }
                                  className="h-9 w-full min-w-0 rounded-lg bg-white text-sm sm:h-8 sm:text-xs"
                                />
                                <Input
                                  type="time"
                                  aria-label={`${label} close time`}
                                  value={row.close}
                                  disabled={!row.enabled}
                                  onChange={(e) =>
                                    setOpeningHours(
                                      draft.knowledge.openingHours.map((item) =>
                                        item.day === day
                                          ? { ...item, close: e.target.value }
                                          : item,
                                      ),
                                    )
                                  }
                                  className="h-9 w-full min-w-0 rounded-lg bg-white text-sm sm:h-8 sm:text-xs"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between pb-1">
                        <Label>Common FAQs</Label>
                        <span className="text-xs text-muted-foreground">Optional</span>
                      </div>
                      <div className="divide-y divide-border/50">
                        {draft.knowledge.faqEntries.slice(0, 4).map((faq, index) => (
                          <div
                            key={index}
                            className="space-y-2 py-3 first:pt-0 last:pb-1 sm:grid sm:grid-cols-[1fr_1.2fr_auto] sm:items-center sm:gap-2 sm:space-y-0"
                          >
                            <Input
                              aria-label={`FAQ question ${index + 1}`}
                              value={faq.question}
                              onChange={(e) =>
                                updateKnowledge({
                                  faqEntries: draft.knowledge.faqEntries.map((item, i) =>
                                    i === index ? { ...item, question: e.target.value } : item,
                                  ),
                                })
                              }
                              placeholder="Question"
                              className="h-10 w-full rounded-xl bg-white text-base sm:text-sm"
                            />
                            <Input
                              aria-label={`FAQ answer ${index + 1}`}
                              value={faq.answer}
                              onChange={(e) =>
                                updateKnowledge({
                                  faqEntries: draft.knowledge.faqEntries.map((item, i) =>
                                    i === index ? { ...item, answer: e.target.value } : item,
                                  ),
                                })
                              }
                              placeholder="Answer"
                              className="h-10 w-full rounded-xl bg-white text-base sm:text-sm"
                            />
                            {draft.knowledge.faqEntries.length > 1 && (
                              <div className="flex justify-end sm:self-center">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label="Remove FAQ"
                                  onClick={() =>
                                    updateKnowledge({
                                      faqEntries: draft.knowledge.faqEntries.filter(
                                        (_, i) => i !== index,
                                      ),
                                    })
                                  }
                                  className="size-10 shrink-0 rounded-xl p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                >
                                  <Trash2 className="size-4" />
                                  <span className="sr-only">Remove</span>
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {draft.knowledge.faqEntries.length < 4 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            updateKnowledge({
                              faqEntries: [...draft.knowledge.faqEntries, emptyFaq()],
                            })
                          }
                          className="mt-1 h-9 w-full rounded-xl border-dashed border-input bg-white/60 text-xs font-medium text-foreground shadow-none hover:bg-secondary/40"
                        >
                          <Plus className="mr-1.5 size-3.5" /> Add another FAQ
                        </Button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="onb-policy">Returns, refunds &amp; rules</Label>
                        <span className="text-xs text-muted-foreground">Optional</span>
                      </div>
                      <Textarea
                        id="onb-policy"
                        rows={2}
                        value={draft.knowledge.policyEntries[0] ?? ""}
                        onChange={(e) => {
                          const list = [...draft.knowledge.policyEntries];
                          list[0] = e.target.value;
                          updateKnowledge({ policyEntries: list });
                        }}
                        placeholder="e.g. 14-day exchanges with receipt."
                        className="rounded-xl bg-white text-base sm:text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SCREEN 5: AI Agent Mode, Voice, Greeting & Handover */}
              {step === 5 && (
                <div className="space-y-4 sm:space-y-6">
                  <div className="text-center">
                    <h2 className="font-display text-[1.15rem] font-semibold tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
                      Set up your AI agent
                    </h2>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      Choose how much the AI handles on its own and who steps in for escalations.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Starting reply mode</Label>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {MODES.map((m) => {
                          const selected = draft.mode === m.key;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => setDraft((prev) => ({ ...prev, mode: m.key }))}
                              className={cn(
                                "cursor-pointer rounded-xl border p-3.5 text-left transition-colors",
                                selected
                                  ? "border-primary bg-primary/5"
                                  : "border-border bg-white hover:border-foreground/30",
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-sm font-semibold text-foreground">
                                  {m.label}
                                </span>
                                {selected && <Check className="size-4 text-primary-ink" />}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                {m.tagline}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="onb-agent-name">Assistant name</Label>
                        <Input
                          id="onb-agent-name"
                          value={draft.personality.name}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              personality: { ...prev.personality, name: e.target.value },
                            }))
                          }
                          placeholder="e.g. Amina"
                          className={fieldInputClass}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="onb-agent-role">Role</Label>
                        <Input
                          id="onb-agent-role"
                          value={draft.personality.role}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              personality: { ...prev.personality, role: e.target.value },
                            }))
                          }
                          placeholder="e.g. customer care"
                          className={fieldInputClass}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Tone of voice</Label>
                      <div className="flex flex-wrap gap-2">
                        {TONES.map((tone) => (
                          <button
                            key={tone}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                personality: { ...prev.personality, tone: tone as Tone },
                              }))
                            }
                            className={cn(
                              "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                              draft.personality.tone === tone
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-white text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {TONE_INFO[tone].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="onb-greeting">First greeting message</Label>
                        <Switch
                          checked={draft.greeting.enabled}
                          onCheckedChange={(checked) =>
                            setDraft((prev) => ({
                              ...prev,
                              greeting: { ...prev.greeting, enabled: checked },
                            }))
                          }
                        />
                      </div>
                      <Input
                        id="onb-greeting"
                        disabled={!draft.greeting.enabled}
                        value={draft.greeting.message}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            greeting: { ...prev.greeting, message: e.target.value },
                          }))
                        }
                        className={fieldInputClass}
                      />
                    </div>

                    <div className="space-y-3 rounded-xl border border-border p-3.5">
                      <div className="space-y-1.5">
                        <Label htmlFor="onb-keywords">Handover keywords</Label>
                        <Input
                          id="onb-keywords"
                          value={draft.escalation.keywords}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              escalation: { ...prev.escalation, keywords: e.target.value },
                            }))
                          }
                          placeholder="refund, complaint, cancel, manager"
                          className="h-10 w-full rounded-xl bg-white text-base sm:text-sm"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <Label className="text-xs font-medium text-muted-foreground">
                          Team members for handovers (optional)
                        </Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              assignment: {
                                ...prev.assignment,
                                members: [
                                  ...prev.assignment.members,
                                  { id: crypto.randomUUID(), name: "", contact: "" },
                                ],
                              },
                            }))
                          }
                          className="h-7 px-2 text-xs"
                        >
                          <Plus className="mr-1 size-3.5" /> Add person
                        </Button>
                      </div>

                      {draft.assignment.members.map((member) => (
                        <div
                          key={member.id}
                          className="grid grid-cols-1 gap-2 rounded-lg border border-border/60 p-2 sm:grid-cols-[1fr_1fr_auto] sm:border-0 sm:p-0"
                        >
                          <Input
                            value={member.name}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                assignment: {
                                  ...prev.assignment,
                                  members: prev.assignment.members.map((m) =>
                                    m.id === member.id ? { ...m, name: e.target.value } : m,
                                  ),
                                },
                              }))
                            }
                            placeholder="Teammate name"
                            className="h-10 w-full rounded-lg bg-white text-base sm:h-9 sm:text-sm"
                          />
                          <Input
                            value={member.contact}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                assignment: {
                                  ...prev.assignment,
                                  members: prev.assignment.members.map((m) =>
                                    m.id === member.id ? { ...m, contact: e.target.value } : m,
                                  ),
                                },
                              }))
                            }
                            placeholder="Email or phone"
                            className="h-10 w-full rounded-lg bg-white text-base sm:h-9 sm:text-sm"
                          />
                          <div className="flex justify-end sm:self-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label="Remove person"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  assignment: {
                                    ...prev.assignment,
                                    members: prev.assignment.members.filter(
                                      (m) => m.id !== member.id,
                                    ),
                                  },
                                }))
                              }
                              className="h-8 gap-1.5 text-xs text-muted-foreground sm:size-9 sm:p-0"
                            >
                              <Trash2 className="size-4" />
                              <span className="sm:hidden">Remove</span>
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SCREEN 6: Connect WhatsApp */}
              {step === 6 && (
                <div className="space-y-4 sm:space-y-6">
                  <div className="text-center">
                    <h2 className="font-display text-[1.15rem] font-semibold tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
                      Connect your WhatsApp number
                    </h2>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      Link your number now, or finish setup and connect anytime from Inbox.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-border bg-secondary/25 p-4 sm:p-6">
                    {waSnapshot?.status === "connected" ? (
                      <div className="flex flex-col items-center gap-2 py-6 text-center">
                        <CheckCircle2 className="size-9 text-primary-ink" />
                        <p className="text-base font-semibold text-foreground">
                          WhatsApp connected
                          {waSnapshot.phoneNumber ? ` (+${waSnapshot.phoneNumber})` : ""}
                        </p>
                        <p className="max-w-sm text-xs text-muted-foreground">
                          Your live chats are syncing into Relay.
                        </p>
                      </div>
                    ) : waSnapshot?.status === "waiting_qr" ? (
                      <div className="flex flex-col-reverse items-center gap-5 sm:grid sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6">
                        <ol className="space-y-2 text-sm text-foreground">
                          <li>1. Open WhatsApp on your phone.</li>
                          <li>2. Go to Settings → Linked Devices.</li>
                          <li>3. Tap Link a Device and scan this code.</li>
                        </ol>
                        <StepQrImage value={waSnapshot.qr} />
                      </div>
                    ) : waSnapshot?.status === "initializing" ||
                      waSnapshot?.status === "connecting" ? (
                      <div className="flex flex-col items-center gap-2.5 py-8 text-center">
                        <Loader2 className="size-6 animate-spin text-primary-ink" />
                        <p className="text-sm font-medium text-foreground">
                          {waSnapshot.status === "connecting"
                            ? "Finishing connection…"
                            : "Preparing your QR code…"}
                        </p>
                      </div>
                    ) : whatsapp.phase === "ready" ? (
                      <div className="flex flex-col items-center gap-3 py-6 text-center">
                        <div className="grid size-11 place-items-center rounded-xl border border-border bg-white text-foreground">
                          <Smartphone className="size-5" />
                        </div>
                        <p className="max-w-sm text-sm font-medium text-foreground">
                          Keep using your phone normally while Relay answers alongside you.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={startingWa}
                          onClick={() => void startWhatsAppLink()}
                          className="mt-1 h-10 rounded-xl px-5"
                        >
                          {startingWa ? (
                            <Loader2 className="mr-2 size-4 animate-spin" />
                          ) : (
                            <QrCode className="mr-2 size-4" />
                          )}
                          Generate QR code
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 py-6 text-center">
                        <Smartphone className="size-6 text-muted-foreground" />
                        <p className="text-sm font-medium text-foreground">
                          WhatsApp QR linking can be completed anytime from Inbox
                        </p>
                        <p className="max-w-sm text-xs text-muted-foreground">
                          Your business profile and AI agent settings are ready to launch.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Seamless Footer: Back left (when >1), Skip + Continue right */}
        <footer className="flex shrink-0 items-center justify-between gap-2 px-4 pt-2 pb-3.5 sm:gap-3 sm:px-9 sm:pt-3 sm:pb-7">
          <div>
            {step > 1 && (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => {
                  goToStep(Math.max(1, step - 1));
                }}
                className="h-9 rounded-lg px-3.5 text-xs sm:h-10 sm:px-5 sm:text-sm"
              >
                Back
              </Button>
            )}
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
            <Button
              type="button"
              variant="ghost"
              disabled={saving || importing}
              onClick={() => void handleSkip()}
              className="h-9 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground sm:h-10 sm:px-4 sm:text-sm"
            >
              {savingAction === "skip" && (
                <Loader2 className="mr-1.5 size-3.5 animate-spin sm:size-4" />
              )}
              <span className="sm:hidden">Skip</span>
              <span className="hidden sm:inline">
                {step < TOTAL_STEPS ? "Skip step" : "Skip for now"}
              </span>
            </Button>

            <Button
              type="button"
              disabled={saving || importing || !canContinue}
              onClick={handleNext}
              className="h-9 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground shadow-none hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 sm:h-10 sm:px-6 sm:text-sm"
            >
              {savingAction === "finish" && (
                <Loader2 className="mr-1.5 size-3.5 animate-spin sm:mr-2 sm:size-4" />
              )}
              {step === TOTAL_STEPS ? "Finish & launch" : "Continue"}
            </Button>
          </div>
        </footer>
      </div>

      {/* Nested Website Import Modal */}
      {importModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Import from website"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
        >
          <div className="rise w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-black/10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Import from website
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Enter your website URL. We&apos;ll scrape the page, refine the details with AI,
                  and prefill your setup sections.
                </p>
              </div>
              <button
                type="button"
                disabled={importing}
                aria-label="Close import modal"
                onClick={() => setImportModalOpen(false)}
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!importing && importModalUrl.trim()) {
                  void handleImportWebsite();
                }
              }}
              className="mt-5 space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="import-website-url" className="text-sm font-medium">
                  Website URL
                </Label>
                <Input
                  id="import-website-url"
                  autoFocus
                  value={importModalUrl}
                  disabled={importing}
                  onChange={(e) => {
                    setImportError(null);
                    setImportModalUrl(e.target.value);
                  }}
                  placeholder="https://yourbusiness.com"
                  className={fieldInputClass}
                />
              </div>

              {importError && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {importError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={importing}
                  onClick={() => setImportModalOpen(false)}
                  className="h-10 rounded-lg px-4"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={importing || !importModalUrl.trim()}
                  className="h-10 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground shadow-none hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                >
                  {importing ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Importing…
                    </>
                  ) : (
                    "Import & prefill"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
