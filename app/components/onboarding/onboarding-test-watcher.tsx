'use client';

import { useEffect, useRef } from 'react';
import { useOnboardingStore } from '~/stores/onboarding-store';

interface OnboardingTestWatcherProps {
  isComplete: boolean;
  isStreaming: boolean;
}

export const OnboardingTestWatcher = ({
  isComplete,
  isStreaming,
}: OnboardingTestWatcherProps) => {
  const tour = useOnboardingStore((s) => s.tour);
  const hasAdvanced = useRef(false);

  useEffect(() => {
    if (!tour) return;
    const { currentStep, setCurrentStep } = tour;
    if (currentStep !== 6 && currentStep !== 7) {
      hasAdvanced.current = false;
      return;
    }
    if (isComplete && !isStreaming && !hasAdvanced.current) {
      hasAdvanced.current = true;
      // Scroll response into view and wait for layout to settle before advancing
      const responseEl = document.getElementById('onboarding-test-response');
      if (responseEl) {
        responseEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const timer = setTimeout(() => {
        setCurrentStep(8);
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [tour, isComplete, isStreaming]);
  return null;
};
