'use client';

import {
  type ComponentType,
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { useOnboardingStore } from '~/stores/onboarding-store';

type Start = (userName: string | null, promptId?: string) => void;
const StartContext = createContext<Start>(() => {});
export const useStartOnboarding = () => ({ start: useContext(StartContext) });

export const OnboardingProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const mounted = useRef(false);
  const attach = useCallback(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      useOnboardingStore.getState().reset();
    };
  }, []);
  const [Overlay, setOverlay] = useState<ComponentType | null>(null);
  const isActive = useOnboardingStore((s) => s.isActive);
  const start = useCallback<Start>(async (userName, promptId) => {
    if (!mounted.current || useOnboardingStore.getState().isActive) return;
    // Keep a resumed editor read-only from navigation until the tour fills it.
    setOverlay(null);
    useOnboardingStore.getState().start(userName, promptId);
    try {
      const { OnboardingOverlay } = await import('./onboarding-overlay.client');
      if (mounted.current) setOverlay(() => OnboardingOverlay);
    } catch {
      if (!mounted.current) return;
      useOnboardingStore.getState().reset();
      toast.error(
        'Unable to load the tour. Check your connection and refresh the page to try again.',
      );
    }
  }, []);

  return (
    <StartContext.Provider value={start}>
      <div ref={attach} className="relative w-full">
        {children}
      </div>
      {Overlay && isActive && <Overlay />}
    </StartContext.Provider>
  );
};
