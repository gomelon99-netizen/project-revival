import { createContext, useContext } from "react";

export interface OnboardingContextValue {
  openOnboarding: (step?: number) => void;
}

export const OnboardingContext = createContext<OnboardingContextValue>({
  openOnboarding: () => {},
});

export function useOnboarding() {
  return useContext(OnboardingContext);
}
