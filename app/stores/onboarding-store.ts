import { create } from 'zustand';

type OnboardingState = {
  isActive: boolean;
  tour: { currentStep: number; setCurrentStep: (step: number) => void } | null;
  createdPromptId: string | null;
  userName: string | null;
  isCreatingPrompt: boolean;
};

type OnboardingActions = {
  start: (userName: string | null, promptId?: string) => void;
  setCreatedPromptId: (id: string) => void;
  setIsCreatingPrompt: (v: boolean) => void;
  reset: () => void;
};

type OnboardingStore = OnboardingState & OnboardingActions;

const initialState: OnboardingState = {
  isActive: false,
  tour: null,
  createdPromptId: null,
  userName: null,
  isCreatingPrompt: false,
};

export const useOnboardingStore = create<OnboardingStore>()((set) => ({
  ...initialState,
  start: (userName, promptId) =>
    set({ isActive: true, userName, createdPromptId: promptId ?? null }),
  setCreatedPromptId: (id) => set({ createdPromptId: id }),
  setIsCreatingPrompt: (v) => set({ isCreatingPrompt: v }),
  reset: () => set(initialState),
}));
