import { useSyncExternalStore } from 'react';
import type { ShouldRevalidateFunctionArgs } from 'react-router';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLoaderData,
  useLocation,
  useMatches,
} from 'react-router';
import {
  PreventFlashOnWrongTheme,
  ThemeProvider,
  useTheme,
} from 'remix-themes';
import { cloudflareContext, orgContext, sessionContext } from '~/context';
import { parseCookie } from '~/lib/cookies';
import { dashboardContext, rootStatements } from '~/lib/dashboard.server';
import { authMiddleware } from '~/middleware/auth';
import { orgMiddleware } from '~/middleware/org';
import { themeSessionResolver } from '~/sessions.server';

import type { Route } from './+types/root';
import './app.css';

export const middleware: Route.MiddlewareFunction[] = [
  authMiddleware,
  orgMiddleware,
];

const LAYOUT_COOKIE_NAME = 'panel-layout';

export const loader = async ({ request, context }: Route.LoaderArgs) => {
  const cookieHeader = request.headers.get('Cookie') || '';
  const layoutCookie = parseCookie(cookieHeader, LAYOUT_COOKIE_NAME);

  // Use cached session from authMiddleware (already fetched once)
  const session = context.get(sessionContext);

  // Get theme from cookie session
  const { getTheme } = await themeSessionResolver(request);

  // Fetch all root loader data for the active org in a single D1 batch.
  // (orgContext may not be set on public routes)
  let subscription = null;
  let memberRole = null;
  let resourceCounts = null;
  let enabledModels: string[] = [];
  let organizationId: string | null = null;
  const userState: Record<string, string> = {};
  try {
    const org = context.get(orgContext);
    organizationId = org.organizationId;
    const db = context.get(cloudflareContext).env.promptly;
    const userId = session?.user?.id;

    const dashboard = context.get(dashboardContext);
    const [plan, prompts, members, usage, models, state, role] =
      dashboard?.root ??
      (await db.batch([
        ...rootStatements(db, userId ?? '', organizationId),
        db
          .prepare(
            'SELECT role FROM member WHERE user_id = ? AND organization_id = ? LIMIT 1',
          )
          .bind(userId ?? '', organizationId),
      ]));

    // Process subscription
    const PLAN_LIMITS = {
      free: { prompts: 3, teamMembers: 1, apiCalls: 5000 },
      pro: { prompts: -1, teamMembers: 5, apiCalls: 50000 },
      enterprise: { prompts: -1, teamMembers: -1, apiCalls: -1 },
    } as const;
    const FREE_STATUS = {
      plan: 'free' as const,
      status: 'expired' as const,
      isTrial: false,
      hadTrial: false,
      daysLeft: null,
      limits: PLAN_LIMITS.free,
      cancelAtPeriodEnd: false,
      periodEnd: null,
    };

    const subRow = plan.results[0] as
      | {
          id: string;
          plan: string;
          status: string;
          trial_end: number | null;
          period_end: number | null;
          cancel_at_period_end: number;
        }
      | undefined;

    if (!subRow) {
      subscription = FREE_STATUS;
    } else {
      const nowMs = Date.now();
      // Lazy trial expiration
      if (
        subRow.status === 'trialing' &&
        subRow.trial_end &&
        subRow.trial_end < nowMs
      ) {
        await db
          .prepare(
            'UPDATE subscription SET status = ?, plan = ?, updated_at = ? WHERE id = ?',
          )
          .bind('expired', 'free', nowMs, subRow.id)
          .run();
        subscription = { ...FREE_STATUS, hadTrial: true };
      } else {
        const isTrial = subRow.status === 'trialing';
        const daysLeft =
          isTrial && subRow.trial_end
            ? Math.max(
                0,
                Math.ceil((subRow.trial_end - nowMs) / (1000 * 60 * 60 * 24)),
              )
            : null;
        const limits =
          subRow.plan in PLAN_LIMITS
            ? PLAN_LIMITS[subRow.plan as keyof typeof PLAN_LIMITS]
            : PLAN_LIMITS.free;
        subscription = {
          plan: subRow.plan,
          status: subRow.status,
          isTrial,
          hadTrial: true,
          daysLeft,
          limits,
          cancelAtPeriodEnd: subRow.cancel_at_period_end === 1,
          periodEnd: subRow.period_end ?? null,
        };
      }
    }

    // Process member role
    const roleRow = dashboard
      ? { role: org.memberRole }
      : (role.results[0] as { role: string } | undefined);
    memberRole =
      userId && roleRow ? (roleRow.role as 'owner' | 'admin' | 'member') : null;

    // Process resource counts
    const promptCount =
      (prompts.results[0] as { count: number } | undefined)?.count ?? 0;
    const memberCount =
      (members.results[0] as { count: number } | undefined)?.count ?? 0;
    const apiCallCount =
      (usage.results[0] as { count: number } | undefined)?.count ?? 0;
    resourceCounts = { promptCount, memberCount, apiCallCount };

    // Process enabled models
    const modelRows = models.results as
      | { enabled_models: string }[]
      | undefined;
    if (modelRows) {
      const modelSet = new Set<string>();
      for (const row of modelRows) {
        const models = JSON.parse(row.enabled_models) as string[];
        for (const model of models) {
          modelSet.add(model);
        }
      }
      enabledModels = [...modelSet];
    }

    // Process user state
    const userStateRows = state.results as
      | { key: string; value: string }[]
      | undefined;
    if (userStateRows) {
      for (const row of userStateRows) {
        userState[row.key] = row.value;
      }
    }
  } catch {
    // No org context (public route or unauthenticated) — defaults stay null
  }

  return {
    serverLayoutCookie: layoutCookie ?? null,
    user: session?.user ?? null,
    theme: getTheme(),
    subscription,
    memberRole,
    resourceCounts,
    enabledModels,
    organizationId,
    userState,
  };
};

export const shouldRevalidate = ({
  formAction,
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs): boolean => {
  // Form actions: only revalidate for mutations that change root loader data
  if (formAction) {
    // The login and logout redirects keep the root route mounted.
    const path = formAction.split('?')[0];
    if (path === '/login' || path === '/logout') {
      return currentUrl.pathname !== nextUrl.pathname;
    }

    return (
      formAction.includes('/subscription/') ||
      formAction.includes('/api/auth/') ||
      formAction.includes('/team/') ||
      formAction.includes('/api/prompts/create') ||
      formAction.includes('/api/prompts/delete') ||
      formAction.includes('/api/snippets/create') ||
      formAction.includes('/api/snippets/delete') ||
      formAction.includes('/api/composers/create') ||
      formAction.includes('/api/composers/delete') ||
      formAction.includes('/api/settings/') ||
      formAction.includes('/api/user-state')
    );
  }

  // Navigation: skip revalidation when staying in the same top-level section.
  // Root loader data (subscription, role, resource counts, models) rarely changes
  // within a section. Cross-section navigations still revalidate for lazy trial expiry.
  const currentSection = currentUrl.pathname.split('/')[1];
  const nextSection = nextUrl.pathname.split('/')[1];
  if (currentSection === nextSection) return false;

  return defaultShouldRevalidate;
};

const CDN = 'https://images.keepfre.sh/app/icons/promptly/';

export const links: Route.LinksFunction = () => [
  {
    rel: 'icon',
    href: `${CDN}favicon.ico`,
    sizes: '32x32',
    media: '(prefers-color-scheme: dark)',
  },
  {
    rel: 'icon',
    href: `${CDN}promptly-light_64x64.webp`,
    sizes: '64x64',
    type: 'image/webp',
    media: '(prefers-color-scheme: light)',
  },
  {
    rel: 'apple-touch-icon',
    href: `${CDN}apple-touch-icon.png`,
    sizes: '180x180',
  },
  { rel: 'manifest', href: '/site.webmanifest' },
];

const AppWithTheme = ({ children }: { children: React.ReactNode }) => {
  const data = useLoaderData<typeof loader>();
  // Reuse the IDs from routes.ts to avoid loading marketing data on every route.
  const isMarketingPage = useMatches().some(
    ({ id }) => id === 'routes/landing' || id.startsWith('marketing/'),
  );
  const [theme] = useTheme();

  return (
    <html lang="en" className={theme ?? ''} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <PreventFlashOnWrongTheme ssrTheme={Boolean(data?.theme)} />
        <Meta />
        <Links />
        {!isMarketingPage && (
          <link
            rel="preload"
            href="/fonts/inter-latin.woff2"
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        )}
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
};

export const Layout = ({ children }: { children: React.ReactNode }) => {
  const data = useLoaderData<typeof loader>();

  return (
    <ThemeProvider
      specifiedTheme={data?.theme ?? null}
      themeAction="/api/set-theme"
    >
      <AppWithTheme>{children}</AppWithTheme>
    </ThemeProvider>
  );
};

const App = () => {
  return <Outlet />;
};

export default App;

const watchConnection = (notify: () => void) => {
  window.addEventListener('offline', notify);
  window.addEventListener('online', notify);
  return () => {
    window.removeEventListener('offline', notify);
    window.removeEventListener('online', notify);
  };
};

const DashboardRetry = () => {
  const offline = useSyncExternalStore(
    watchConnection,
    () => navigator.onLine === false,
    () => false,
  );
  return (
    <>
      <p role="alert" className="mt-2 text-sm text-muted-foreground">
        {offline
          ? 'You’re offline. Reconnect to try again.'
          : 'Check your connection or wait a moment, then try again.'}
      </p>
      {!offline && (
        <a
          href="/dashboard"
          className="mt-6 inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Try again
        </a>
      )}
    </>
  );
};

export const ErrorBoundary = ({ error }: Route.ErrorBoundaryProps) => {
  const { pathname } = useLocation();
  // Gateway responses keep their status. A reset or an unreadable data
  // response can reach the boundary as an ordinary Error instead.
  if (
    pathname === '/dashboard' &&
    (isRouteErrorResponse(error) ? error.status >= 500 : error instanceof Error)
  ) {
    return (
      <main className="grid min-h-svh place-items-center p-6">
        <div className="max-w-sm text-center">
          <h1
            className="text-2xl font-semibold tracking-tight"
            ref={(node) => {
              if (node)
                window.dispatchEvent(new Event('promptly:dashboard-error'));
            }}
          >
            Couldn’t load the dashboard
          </h1>
          <DashboardRetry />
        </div>
      </main>
    );
  }

  let message = 'Oops!';
  let details = 'An unexpected error occurred.';
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : 'Error';
    details =
      error.status === 404
        ? 'The requested page could not be found.'
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
};
