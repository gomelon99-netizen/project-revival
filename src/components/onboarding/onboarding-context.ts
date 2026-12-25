import { createContext, useContext } from "react";

import type { MissingSectionId } from "@/lib/agent/missing-setup";

export interface OnboardingContextValue {
  openOnboarding: (step?: number) => void;
  openCompleteSetup: (sectionId?: MissingSectionId) => void;
}

export const OnboardingContext = createContext<OnboardingContextValue>({
  openOnboarding: () => {},
  openCompleteSetup: () => {},
});

export function useOnboarding() {
  return useContext(OnboardingContext);
}
