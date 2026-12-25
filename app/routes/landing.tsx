import { FAQSection } from '~/components/landing/faq-section';
import { FeaturesGridSection } from '~/components/landing/features-grid-section';
import { FooterSection } from '~/components/landing/footer-section';
import { HeroSection } from '~/components/landing/hero-section';
import { HowItWorksSection } from '~/components/landing/how-it-works-section';
import { Navigation } from '~/components/landing/navigation';
import { PricingSection } from '~/components/landing/pricing-section';
import { PromptExample } from '~/components/landing/prompt-example';
import { ShowreelSection } from '~/components/landing/showreel-section';
import { SolutionSection } from '~/components/landing/solution-section';
import { getAuth } from '~/lib/auth.server';
import { marketingMeta } from '~/lib/marketing';
import type { Route } from './+types/landing';

export const loader = async ({ request, context }: Route.LoaderArgs) => {
  const auth = getAuth(context);
  const session = await auth.api.getSession({ headers: request.headers });

  return {
    isAuthenticated: !!session?.user,
  };
};

const description =
  'Give writers, product managers and developers one place to edit, test and publish AI prompts. Connect your app with the TypeScript SDK or REST API.';

export const meta = () => [
  ...marketingMeta({
    title: 'The Prompt CMS for Teams Building with AI | Promptly',
    description,
    path: '/',
  }),
  {
    'script:ld+json': {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': 'https://promptlycms.com/#organization',
          name: 'Promptly',
          url: 'https://promptlycms.com/',
          sameAs: ['https://github.com/barclayd/promptly'],
        },
        {
          '@type': 'WebSite',
          name: 'Promptly',
          url: 'https://promptlycms.com/',
          description,
          publisher: { '@id': 'https://promptlycms.com/#organization' },
        },
      ],
    },
  },
];

const Landing = ({ loaderData }: Route.ComponentProps) => (
  <div className="min-h-screen bg-background overflow-x-hidden">
    <Navigation isAuthenticated={loaderData.isAuthenticated} />
    {/* Keep the static export complete. A streaming Suspense boundary would
        leave content in a hidden container until its reveal script runs. */}
    <main>
      <HeroSection />
      <PromptExample />
      <SolutionSection />
      <ShowreelSection />
      <FeaturesGridSection />
      <HowItWorksSection />
      <PricingSection />
      <FAQSection />
    </main>
    <FooterSection />
  </div>
);

export default Landing;
