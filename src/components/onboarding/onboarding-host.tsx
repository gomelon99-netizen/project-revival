import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { CompleteSetupModal } from "@/components/onboarding/complete-setup-modal";
import { OnboardingContext } from "@/components/onboarding/onboarding-context";
import { OnboardingModal } from "@/components/onboarding/onboarding-modal";
import { WelcomeCelebration } from "@/components/onboarding/welcome-celebration";
import { Button } from "@/components/ui/button";
import type { MissingSectionId } from "@/lib/agent/missing-setup";
import { agentSettingsQuery } from "@/lib/agent/queries";

function welcomeSeenStorageKey(userId?: string): string {
  return `relay:welcome-seen:v1:${userId || "default"}`;
}

function readLocalWelcomeSeen(userId?: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(welcomeSeenStorageKey(userId)) === "1";
  } catch {
    return false;
  }
}

function markLocalWelcomeSeen(userId?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(welcomeSeenStorageKey(userId), "1");
  } catch {
    // Ignore storage failures.
  }
}

function LockedWorkspaceBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 flex select-none overflow-hidden bg-[#f4f5f7] blur-[3px]"
    >
      {/* Simulated blurred sidebar matching the reference layout */}
      <div className="hidden w-56 shrink-0 flex-col border-r border-black/5 bg-[#f8f9fa] p-5 md:flex">
        <div className="flex items-center gap-2">
          <div className="size-6 rounded-md bg-black/15" />
          <div className="h-3.5 w-20 rounded bg-black/15" />
        </div>
        <div className="mt-7 space-y-3.5">
          {["w-24", "w-28", "w-20", "w-32", "w-24", "w-28", "w-20", "w-24"].map(
            (widthClass, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <div className="size-4 rounded bg-black/15" />
                <div className={`h-3 rounded bg-black/15 ${widthClass}`} />
              </div>
            ),
          )}
        </div>
        <div className="mt-auto space-y-3 pt-6">
          <div className="flex items-center gap-3">
            <div className="size-4 rounded bg-black/12" />
            <div className="h-3 w-24 rounded bg-black/12" />
          </div>
          <div className="flex items-center gap-3">
            <div className="size-4 rounded bg-black/12" />
            <div className="h-3 w-20 rounded bg-black/12" />
          </div>
        </div>
      </div>

      {/* Simulated blurred dashboard canvas behind the floating modal */}
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-end gap-3">
          <div className="h-8 w-36 rounded-full bg-black/8" />
          <div className="h-8 w-28 rounded-full bg-black/8" />
          <div className="size-8 rounded-full bg-primary/35" />
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div className="h-36 rounded-2xl border border-black/5 bg-white/80 p-5" />
          <div className="h-36 rounded-2xl border border-black/5 bg-white/80 p-5" />
          <div className="h-36 rounded-2xl border border-black/5 bg-gradient-to-br from-amber-300/70 to-orange-400/75 p-5" />
        </div>

        <div className="mt-6 grid flex-1 grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
          <div className="rounded-2xl border border-black/5 bg-white/85 p-6">
            <div className="h-4 w-40 rounded bg-black/10" />
            <div className="mt-6 space-y-4">
              <div className="h-10 rounded-lg bg-black/5" />
              <div className="h-10 rounded-lg bg-black/5" />
              <div className="h-10 rounded-lg bg-black/5" />
            </div>
          </div>
          <div className="rounded-2xl border border-black/5 bg-white/85 p-6">
            <div className="h-4 w-32 rounded bg-black/10" />
            <div className="mt-6 h-36 rounded-xl bg-black/5" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function OnboardingProvider({
  userId,
  children,
}: {
  userId?: string | undefined;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const settings = useQuery(agentSettingsQuery());
  const [manualOpen, setManualOpen] = useState(false);
  const [targetStep, setTargetStep] = useState<number | undefined>(undefined);
  const [completeSetupOpen, setCompleteSetupOpen] = useState(false);
  const [completeSetupSectionId, setCompleteSetupSectionId] = useState<
    MissingSectionId | undefined
  >(undefined);
  const [celebration, setCelebration] = useState<{
    businessName: string;
    offeringType: "products" | "services";
    skipped?: boolean;
    welcomeEmailSent?: boolean;
  } | null>(null);

  const openOnboarding = useCallback((step?: number) => {
    setTargetStep(step);
    setManualOpen(true);
  }, []);

  const openCompleteSetup = useCallback((sectionId?: MissingSectionId) => {
    setCompleteSetupSectionId(sectionId);
    setCompleteSetupOpen(true);
  }, []);

  const handleFinishCelebration = useCallback(() => {
    markLocalWelcomeSeen(userId);
    setCelebration(null);
    void navigate({ to: "/inbox" });
  }, [navigate, userId]);

  if (settings.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <Loader2 aria-label="Loading workspace" className="size-6 animate-spin text-primary-ink" />
      </div>
    );
  }

  if (settings.isError || !settings.data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <p className="text-sm text-muted-foreground">
          Could not load your workspace setup. Please try again.
        </p>
        <Button type="button" variant="outline" onClick={() => void settings.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const onboardingCompleted = settings.data.knowledge.onboardingCompleted === true;
  const welcomeAlreadyShown =
    settings.data.knowledge.welcomeSeen === true ||
    onboardingCompleted ||
    readLocalWelcomeSeen(userId);

  // Hard gate: nobody accesses the real dashboard routes until onboarding is finished or skipped.
  if (!onboardingCompleted || celebration !== null) {
    return (
      <OnboardingContext.Provider value={{ openOnboarding, openCompleteSetup }}>
        <LockedWorkspaceBackdrop />

        {celebration !== null ? (
          <WelcomeCelebration
            businessName={celebration.businessName}
            offeringType={celebration.offeringType}
            skipped={celebration.skipped}
            welcomeEmailSent={celebration.welcomeEmailSent}
            onContinue={handleFinishCelebration}
          />
        ) : (
          <OnboardingModal
            required
            welcomeAlreadyShown={welcomeAlreadyShown}
            userId={userId}
            initialStep={targetStep}
            initialSettings={settings.data}
            onComplete={(result) => {
              if (!welcomeAlreadyShown) {
                markLocalWelcomeSeen(userId);
                setCelebration(result);
              } else {
                void navigate({ to: "/inbox" });
              }
            }}
          />
        )}
      </OnboardingContext.Provider>
    );
  }

  return (
    <OnboardingContext.Provider value={{ openOnboarding, openCompleteSetup }}>
      {children}

      {completeSetupOpen && (
        <CompleteSetupModal
          initialSettings={settings.data}
          initialSectionId={completeSetupSectionId}
          onClose={() => {
            setCompleteSetupOpen(false);
            setCompleteSetupSectionId(undefined);
          }}
        />
      )}

      {manualOpen && (
        <OnboardingModal
          required={false}
          welcomeAlreadyShown
          userId={userId}
          initialStep={targetStep}
          initialSettings={settings.data}
          onClose={() => {
            setManualOpen(false);
            setTargetStep(undefined);
          }}
          onComplete={() => {
            setManualOpen(false);
            setTargetStep(undefined);
            toast.success("Business setup saved.");
          }}
        />
      )}
    </OnboardingContext.Provider>
  );
}
