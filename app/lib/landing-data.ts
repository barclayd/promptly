import {
  IconAlertCircle,
  IconClock,
  IconCode,
  IconCoin,
  IconGitBranch,
  IconLock,
  IconPuzzle,
  IconRocket,
  IconUserOff,
  IconUsers,
} from '@tabler/icons-react';
import type { ComponentType } from 'react';

export type PainPoint = {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
};

export const painPoints: PainPoint[] = [
  {
    icon: IconCode,
    title: 'Prompts buried in code',
    description:
      'One support reply draws on instructions scattered across template strings and config files.',
  },
  {
    icon: IconClock,
    title: 'Waiting for deployments',
    description:
      'Changing a single sentence means opening a pull request and waiting for the next release.',
  },
  {
    icon: IconGitBranch,
    title: 'Which version is live?',
    description:
      'When an answer changes, you have to work backwards from the deployed build to find the exact prompt.',
  },
  {
    icon: IconAlertCircle,
    title: 'Cost surprises',
    description:
      'A longer prompt adds a few tokens to one call. Across thousands of requests, the extra cost adds up.',
  },
  {
    icon: IconUserOff,
    title: 'Domain experts locked out',
    description:
      'The people who know your customers best need to ask an engineer to change the wording.',
  },
  {
    icon: IconLock,
    title: 'Feedback stuck in chat',
    description:
      'Your team reviews one draft in a document while the app keeps using another.',
  },
];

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
    badge: 'Live',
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

export type AudienceCard = {
  title: string;
  forRole: string;
  benefits: string[];
};

export const audienceCards: AudienceCard[] = [
  {
    title: 'For Developers',
    forRole: 'developers',
    benefits: [
      "Use prompts with Vercel's AI SDK",
      'TypeScript SDK and REST API',
      'Input schemas with Zod',
      'Generate types for prompt variables',
      'Pin a version or fetch the latest release',
    ],
  },
  {
    title: 'For Editors',
    forRole: 'editors',
    benefits: [
      'Write instructions in plain text',
      'Test prompts before publishing',
      'Compare drafts with published versions',
      'Edit the same draft with your team',
      'Restore earlier wording to a draft',
    ],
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

export type Testimonial = {
  quote: string;
  author: string;
  role: string;
  company: string;
  avatar?: string;
};

export const testimonials: Testimonial[] = [
  {
    quote:
      'We cut our prompt iteration cycle from days to minutes. Our content team can now experiment freely without waiting for engineering.',
    author: 'Sarah D-G',
    role: 'Head of Product Marketing',
    company: 'AnyVan',
  },
  {
    quote:
      'The cost tracking alone paid for itself in the first week. We found a runaway prompt that was costing us $2000/day. Promptly gave us visibility and controls to run AI at scale.',
    author: 'Dan B',
    role: 'CTO',
    company: 'KeepFresh',
  },
  {
    quote:
      'Finally, our product team can own their prompts. Engineers focus on building features, not sending Google Docs changes back and forth.',
    author: 'Hannah S',
    role: 'Head of CRM',
    company: 'AVB',
  },
];

export const companyLogos = [
  'AnyVan',
  'KeepFresh',
  'AVB',
  'myFridge',
  'TripSplit',
];

export const stats = [
  { value: '122', label: 'Teams' },
  { value: '5,000', label: 'Monthly API calls on Free' },
  { value: '99.9%', label: 'Uptime SLA' },
];
