'use client';

import { NextStepProvider, NextStepReact, useNextStep } from 'nextstepjs';
import { useReactRouterAdapter } from 'nextstepjs/adapters/react-router';
import { useCallback, useEffect } from 'react';
import { useNavigate, useRouteLoaderData } from 'react-router';
import { OnboardingTourCard } from '~/components/onboarding/onboarding-tour-card';
import {
  fillPromptEditor,
  useOnboardingOrchestrator,
} from '~/hooks/use-onboarding-orchestrator';
import {
  markOnboardingCompleted,
  markOnboardingSkipped,
} from '~/hooks/use-onboarding-tour';
import { onboardingTour } from '~/lib/onboarding-steps';
import type { loader as rootLoader } from '~/root';
import { useOnboardingStore } from '~/stores/onboarding-store';

const tours = [onboardingTour];

export const OnboardingOverlay = () => (
  <NextStepProvider>
    <Tour />
  </NextStepProvider>
);

const Tour = () => {
  const { setCurrentStep, startNextStep, currentStep } = useNextStep();

  useEffect(() => {
    const { createdPromptId, userName, reset } = useOnboardingStore.getState();
    window.addEventListener('popstate', reset);
    const begin = () => {
      startNextStep(onboardingTour.tour);
      if (createdPromptId) {
        setCurrentStep(4);
        fillPromptEditor(userName ?? 'there');
      }
    };
    // On resume the editor must mount before the tour targets its fields.
    const timer = createdPromptId ? setTimeout(begin, 1000) : undefined;
    if (!createdPromptId) begin();
    return () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', reset);
    };
  }, [startNextStep, setCurrentStep]);

  // The editor can advance the tour without importing its animation library.
  useEffect(() => {
    useOnboardingStore.setState({ tour: { currentStep, setCurrentStep } });
  }, [currentStep, setCurrentStep]);

  const navigate = useNavigate();
  const rootData = useRouteLoaderData<typeof rootLoader>('root');
  const userId = rootData?.user?.id ?? null;
  const { onStepChange, onComplete, onSkip } = useOnboardingOrchestrator(
    setCurrentStep,
    userId,
  );

  const handleComplete = useCallback(
    (tourName: string | null) => {
      onComplete(tourName);
      if (userId) markOnboardingCompleted(userId);
      navigate('/settings');
    },
    [onComplete, navigate, userId],
  );

  const handleSkip = useCallback(
    (step: number, tourName: string | null) => {
      onSkip(step, tourName);
      if (userId) markOnboardingSkipped(userId);
    },
    [onSkip, userId],
  );

  return (
    <NextStepReact
      steps={tours}
      navigationAdapter={useReactRouterAdapter}
      cardComponent={OnboardingTourCard}
      onStepChange={onStepChange}
      onComplete={handleComplete}
      onSkip={handleSkip}
      shadowRgb="0, 0, 0"
      shadowOpacity="0.5"
      displayArrow={true}
      clickThroughOverlay={false}
      disableConsoleLogs={true}
      scrollToTop={false}
    >
      {null}
    </NextStepReact>
  );
};
