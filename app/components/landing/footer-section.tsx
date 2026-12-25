import { IconBrandGithub } from '@tabler/icons-react';
import { MeasurementPreference } from '~/components/measurement-preference';
import { Button } from '~/components/ui/button';

const footerLinks = {
  product: [
    { label: 'Features', href: '/#features' },
    { label: 'Pricing', href: '/#pricing' },
    { label: 'Documentation', href: 'https://docs.promptlycms.com' },
    {
      label: 'Changelog',
      href: 'https://github.com/barclayd/promptly-package/blob/main/CHANGELOG.md',
    },
  ],
  resources: [
    { label: 'All guides', href: '/guides' },
    { label: 'Prompt CMS vs Git', href: '/guides/prompt-cms-vs-git' },
    {
      label: 'Move prompts out of code',
      href: '/guides/move-prompts-out-of-code',
    },
    { label: 'MCP server', href: 'https://docs.promptlycms.com/mcp/overview/' },
    { label: 'Contact', href: '/contact' },
  ],
  legal: [
    { label: 'Privacy', href: '/privacy' },
    { label: 'Service details', href: '/terms' },
    { label: 'Security', href: '/security' },
  ],
};

export const FooterSection = () => {
  return (
    <footer className="border-t border-border/50 bg-card">
      {/* CTA Banner */}
      <div className="py-16 bg-gradient-to-b from-muted/50 to-transparent">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4">
            Ready to publish your first prompt?
          </h2>
          <p className="text-muted-foreground mb-8 max-w-lg mx-auto">
            Start with one prompt and try it with sample data.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="shadow-lg shadow-primary/25">
              <a href="https://app.promptlycms.com/sign-up">Start free</a>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href="https://app.promptlycms.com/login">Log in</a>
            </Button>
          </div>
        </div>
      </div>

      {/* Main footer */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-12">
          {/* Brand */}
          <div className="lg:col-span-2">
            <a href="/" className="flex items-center gap-2 mb-4">
              <div className="size-8 rounded-lg bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
                <span className="text-white font-bold text-sm">P</span>
              </div>
              <span className="font-semibold text-lg tracking-tight">
                Promptly
              </span>
            </a>
            <p className="text-sm text-muted-foreground max-w-xs mb-4">
              The prompt CMS for teams building with AI.
            </p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                asChild
                className="text-muted-foreground hover:text-foreground"
              >
                <a
                  href="https://github.com/barclayd/promptly"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Visit our GitHub repository"
                >
                  <IconBrandGithub className="size-4" aria-hidden="true" />
                </a>
              </Button>
            </div>
          </div>

          {/* Product */}
          <div>
            <h3 className="font-semibold mb-4">Product</h3>
            <ul className="space-y-3">
              {footerLinks.product.map((link) => {
                const isExternal = link.href.startsWith('http');
                return (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      {...(isExternal && {
                        target: '_blank',
                        rel: 'noopener noreferrer',
                      })}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Resources */}
          <div>
            <h3 className="font-semibold mb-4">Resources</h3>
            <ul className="space-y-3">
              {footerLinks.resources.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h3 className="font-semibold mb-4">Policies</h3>
            <ul className="space-y-3">
              {footerLinks.legal.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-8 border-t border-border/50 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-sm text-muted-foreground">
            &copy; Promptly. All rights reserved.
          </p>
          <MeasurementPreference />
          <p className="text-sm text-muted-foreground">
            Built by{' '}
            <a
              href="https://danbarclay.dev/promptly"
              className="underline underline-offset-4"
            >
              Dan Barclay
            </a>
            .
          </p>
        </div>
      </div>
    </footer>
  );
};
