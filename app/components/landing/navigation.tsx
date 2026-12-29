import { IconArrowRight, IconMenu2, IconX } from '@tabler/icons-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

const subscribeScroll = (callback: () => void) => {
  // Body is the scroll container (html has overflow-x: hidden + h-full)
  document.body.addEventListener('scroll', callback, { passive: true });
  window.addEventListener('scroll', callback, { passive: true });
  return () => {
    document.body.removeEventListener('scroll', callback);
    window.removeEventListener('scroll', callback);
  };
};

const getScrolled = () => window.scrollY > 20 || document.body.scrollTop > 20;

const getScrolledServer = () => false;

const features = {
  label: 'Features',
  href: '/#features',
  description: 'Explore the editor and developer tools',
};
const demo = {
  label: 'Demo',
  href: '/#demo',
  description: 'See Promptly in 60 seconds',
};
const docs = {
  label: 'Docs',
  href: 'https://docs.promptlycms.com',
  description: 'API and SDK documentation',
};
const pricing = {
  label: 'Pricing',
  href: '/#pricing',
  description: 'Plans for every team size',
};
const faq = {
  label: 'FAQ',
  href: '/#faq',
  description: 'Common questions answered',
};

const homepageLinks = [
  features,
  demo,
  { ...docs, label: 'For Developers' },
  pricing,
  faq,
];
const publicLinks = [
  {
    label: 'Tools',
    href: '/tools',
    description: 'Compare prompts, costs and schemas',
  },
  {
    label: 'Example',
    href: '/#example',
    description: 'Compare a draft and a published prompt',
  },
  features,
  demo,
  {
    label: 'Guides',
    href: '/guides',
    description: 'Edit, test and release prompts with your team',
  },
  docs,
  pricing,
  faq,
];

type NavigationProps = {
  isAuthenticated?: boolean;
  homepage?: boolean;
};

export const Navigation = ({
  isAuthenticated = false,
  homepage = false,
}: NavigationProps) => {
  const navLinks = homepage ? homepageLinks : publicLinks;
  const desktop = homepage ? 'md:flex' : 'lg:flex';
  const mobile = homepage ? 'md:hidden' : 'lg:hidden';
  const shadow = homepage
    ? 'shadow-primary/25'
    : 'shadow-primary/15 dark:shadow-none';
  const isScrolled = useSyncExternalStore(
    subscribeScroll,
    getScrolled,
    getScrolledServer,
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  const closeMobileMenu = () => setMobileOpen(false);

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
          // Glass effect only when scrolled (same behavior on mobile and desktop)
          isScrolled
            ? [
                'bg-white/75 dark:bg-zinc-950/80',
                'backdrop-blur-xl backdrop-saturate-[1.8]',
                'border-b border-white/20 dark:border-white/10',
                'shadow-[0_4px_30px_rgba(0,0,0,0.1)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.25)]',
              ]
            : 'bg-transparent',
        )}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav className="flex h-16 items-center justify-between">
            {/* Logo */}
            <a href="/" className="flex items-center gap-2 group">
              <img
                src="https://images.keepfre.sh/app/icons/promptly/promptly-light_64x64.webp"
                alt=""
                width={32}
                height={32}
                fetchPriority="high"
                className="size-8 dark:hidden"
              />
              <img
                src="https://images.keepfre.sh/app/icons/promptly/promptly_64x_64.webp"
                alt=""
                width={32}
                height={32}
                fetchPriority="high"
                className="size-8 hidden dark:block"
              />
              <span className="font-semibold text-lg tracking-tight">
                Promptly
              </span>
            </a>

            {/* Desktop Nav */}
            <nav
              className={cn('hidden items-center gap-1', desktop)}
              aria-label="Main navigation"
            >
              {navLinks.map((link) => {
                const isExternal = link.href.startsWith('http');
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    {...(isExternal && {
                      target: '_blank',
                      rel: 'noopener noreferrer',
                    })}
                    className={cn(
                      'px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-accent/50',
                      homepage && 'md:max-lg:px-2',
                    )}
                  >
                    {link.label}
                  </a>
                );
              })}
            </nav>

            {/* Desktop CTAs */}
            <div className={cn('hidden items-center gap-3', desktop)}>
              {isAuthenticated ? (
                <Button asChild className={cn('shadow-lg', shadow)}>
                  <a href="/dashboard">Go to Dashboard</a>
                </Button>
              ) : (
                <>
                  <Button variant="ghost" asChild>
                    <a href="https://app.promptlycms.com/login">Log in</a>
                  </Button>
                  <Button asChild className={cn('shadow-lg', shadow)}>
                    <a href="https://app.promptlycms.com/sign-up">Start free</a>
                  </Button>
                </>
              )}
            </div>

            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className={cn(
                'relative size-10 flex items-center justify-center rounded-lg hover:bg-accent/50 transition-colors',
                mobile,
              )}
              aria-label="Open menu"
            >
              <IconMenu2 className="size-5" />
            </button>
          </nav>
        </div>
      </header>

      {/* Mobile Menu - Full Screen Overlay */}
      <div
        className={cn(
          'fixed inset-0 z-[100] transition-all duration-500',
          mobile,
          mobileOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none',
        )}
        role="dialog"
        inert={!mobileOpen}
        aria-modal="true"
        aria-label="Mobile navigation menu"
        onKeyDown={(e) => e.key === 'Escape' && closeMobileMenu()}
      >
        {/* Backdrop with blur */}
        <button
          type="button"
          className={cn(
            'absolute inset-0 bg-background/95 backdrop-blur-xl transition-all duration-500 cursor-default',
            mobileOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={closeMobileMenu}
          onKeyDown={(e) => e.key === 'Escape' && closeMobileMenu()}
          aria-hidden="true"
          tabIndex={-1}
        />

        {/* Gradient orbs for visual interest */}
        <div
          className="absolute inset-0 overflow-hidden pointer-events-none"
          aria-hidden="true"
        >
          <div
            className={cn(
              'absolute -top-32 -right-32 size-64 rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 blur-3xl transition-all duration-700 delay-100',
              mobileOpen
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 -translate-y-20',
            )}
          />
          <div
            className={cn(
              'absolute -bottom-32 -left-32 size-64 rounded-full bg-gradient-to-br from-pink-500/20 to-orange-500/20 blur-3xl transition-all duration-700 delay-200',
              mobileOpen
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-20',
            )}
          />
        </div>

        {/* Content */}
        <div className="relative h-full overflow-y-auto overscroll-contain flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-4 h-16 shrink-0">
            <div
              className={cn(
                'flex items-center gap-2 transition-all duration-500 delay-75',
                mobileOpen
                  ? 'opacity-100 translate-x-0'
                  : 'opacity-0 -translate-x-4',
              )}
            >
              <img
                src="https://images.keepfre.sh/app/icons/promptly/promptly-light_64x64.webp"
                alt=""
                width={32}
                height={32}
                loading="lazy"
                className="size-8 dark:hidden"
              />
              <img
                src="https://images.keepfre.sh/app/icons/promptly/promptly_64x_64.webp"
                alt=""
                width={32}
                height={32}
                loading="lazy"
                className="size-8 hidden dark:block"
              />
              <span className="font-semibold text-lg tracking-tight">
                Promptly
              </span>
            </div>
            <button
              type="button"
              onClick={closeMobileMenu}
              className={cn(
                'size-10 flex items-center justify-center rounded-full bg-accent/50 hover:bg-accent transition-all duration-500 delay-75',
                mobileOpen
                  ? 'opacity-100 rotate-0 scale-100'
                  : 'opacity-0 rotate-90 scale-75',
              )}
              aria-label="Close menu"
            >
              <IconX className="size-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <div
            className={cn(
              'flex-1 flex flex-col justify-center px-6',
              homepage ? 'pt-4' : 'pt-1',
            )}
          >
            <nav className="space-y-2">
              {navLinks.map((link, index) => {
                const isExternal = link.href.startsWith('http');
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    {...(isExternal && {
                      target: '_blank',
                      rel: 'noopener noreferrer',
                    })}
                    onClick={closeMobileMenu}
                    className={cn(
                      'group block transition-all',
                      homepage ? 'py-4' : 'py-2',
                      mobileOpen
                        ? 'opacity-100 translate-x-0'
                        : 'opacity-0 -translate-x-8',
                    )}
                    style={{
                      transitionDuration: '500ms',
                      transitionDelay: mobileOpen
                        ? `${150 + index * 75}ms`
                        : '0ms',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span
                          className={cn(
                            'font-semibold text-foreground group-hover:text-indigo-500 transition-colors',
                            homepage ? 'text-2xl' : 'text-xl',
                          )}
                        >
                          {link.label}
                        </span>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {link.description}
                        </p>
                      </div>
                      <IconArrowRight className="size-5 text-muted-foreground/50 group-hover:text-indigo-500 group-hover:translate-x-1 transition-all" />
                    </div>
                    <div
                      className={cn(
                        'h-px bg-gradient-to-r from-border via-border/50 to-transparent',
                        homepage ? 'mt-4' : 'mt-2',
                      )}
                    />
                  </a>
                );
              })}
            </nav>
          </div>

          {/* CTAs at bottom */}
          <div className="px-6 pb-8 space-y-3">
            {isAuthenticated ? (
              <Button
                asChild
                size="lg"
                className={cn(
                  'w-full h-14 text-base shadow-lg transition-all',
                  shadow,
                  mobileOpen
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-4',
                )}
                style={{
                  transitionDuration: '500ms',
                  transitionDelay: mobileOpen ? '400ms' : '0ms',
                }}
              >
                <a href="/dashboard" onClick={closeMobileMenu}>
                  Go to Dashboard
                  <IconArrowRight className="size-5 ml-2" />
                </a>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  size="lg"
                  className={cn(
                    'w-full h-14 text-base shadow-lg transition-all',
                    shadow,
                    mobileOpen
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 translate-y-4',
                  )}
                  style={{
                    transitionDuration: '500ms',
                    transitionDelay: mobileOpen ? '400ms' : '0ms',
                  }}
                >
                  <a
                    href="https://app.promptlycms.com/sign-up"
                    onClick={closeMobileMenu}
                  >
                    Start free
                    <IconArrowRight className="size-5 ml-2" />
                  </a>
                </Button>
                <Button
                  variant="outline"
                  asChild
                  size="lg"
                  className={cn(
                    'w-full h-14 text-base transition-all',
                    mobileOpen
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 translate-y-4',
                  )}
                  style={{
                    transitionDuration: '500ms',
                    transitionDelay: mobileOpen ? '475ms' : '0ms',
                  }}
                >
                  <a
                    href="https://app.promptlycms.com/login"
                    onClick={closeMobileMenu}
                  >
                    Log in
                  </a>
                </Button>
              </>
            )}

            {/* Trust indicator */}
            <p
              className={cn(
                'text-center text-xs text-muted-foreground pt-2 transition-all',
                mobileOpen
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-4',
              )}
              style={{
                transitionDuration: '500ms',
                transitionDelay: mobileOpen ? '550ms' : '0ms',
              }}
            >
              No credit card required
            </p>
          </div>
        </div>
      </div>
    </>
  );
};
