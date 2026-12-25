import {
  IconCode,
  IconCoin,
  IconGitBranch,
  IconPuzzle,
  IconRocket,
  IconUsers,
} from '@tabler/icons-react';
import type { ComponentType } from 'react';

export type Feature = {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  badge?: string | string[];
};

export const features: Feature[] = [
  {
    icon: IconUsers,
    title: 'Shared drafts',
    description:
      'Work on the same draft in the editor or through an agent connected over MCP.',
  },
  {
    icon: IconGitBranch,
    title: 'Version history',
    description:
      'Compare changes between versions and bring an earlier revision back into the editor.',
  },
  {
    icon: IconRocket,
    title: 'Publishing',
    description:
      'Keep drafts separate from published prompts. Fetch the latest release or pin a version in your app.',
  },
  {
    icon: IconCoin,
    title: 'Cost estimates',
    description:
      'Estimate costs from token counts and model pricing as you work on a prompt.',
  },
  {
    icon: IconCode,
    title: 'Developer SDK',
    description:
      'Generate TypeScript types for prompt inputs and fetch published prompts by ID.',
    badge: ['TypeScript', 'API'],
  },
  {
    icon: IconPuzzle,
    title: 'Composers',
    description:
      'Build a document from reusable text and prompt outputs, then assemble it in your app.',
  },
];

export type WorkflowStep = {
  step: number;
  title: string;
  description: string;
  visual: 'editor' | 'code' | 'iterate';
};

export const workflowSteps: WorkflowStep[] = [
  {
    step: 1,
    title: 'Create your prompt',
    description:
      'Write instructions, add variables and test the prompt with sample data. Publish the first version.',
    visual: 'editor',
  },
  {
    step: 2,
    title: 'Integrate once',
    description:
      'Use the TypeScript SDK or REST API to fetch your published prompt by ID.',
    visual: 'code',
  },
  {
    step: 3,
    title: 'Publish changes',
    description:
      'Test new wording in a draft. When you publish, the next uncached request for the latest version gets the update.',
    visual: 'iterate',
  },
];

export type PricingTier = {
  name: string;
  price: string;
  period?: string;
  description: string;
  features: string[];
  cta: string;
  href: string;
  trial?: boolean;
};

// Match the limits in subscription.server.ts and the in-app plan comparison.
export const pricingTiers: PricingTier[] = [
  {
    name: 'Free',
    price: '$0',
    period: '/month',
    description: 'For individual projects',
    features: [
      '3 prompts',
      '1 team member',
      '5,000 API calls/month',
      'Version history',
    ],
    cta: 'Start free',
    href: 'https://app.promptlycms.com/sign-up',
  },
  {
    name: 'Pro',
    price: '$29',
    period: '/month',
    description: 'For teams building together',
    features: [
      'Unlimited prompts',
      '5 team members',
      '50,000 API calls/month',
      'Version history',
      'Priority support',
    ],
    cta: 'Start free trial',
    href: 'https://app.promptlycms.com/sign-up',
    trial: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    description: 'For larger organisations',
    features: [
      'Unlimited prompts',
      'Unlimited team members',
      'Unlimited API calls',
      'Version history',
    ],
    cta: 'Contact sales',
    href: '/contact',
  },
];
