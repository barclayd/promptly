import { useContext, useState } from 'react';
import {
  data,
  Link,
  redirect,
  UNSAFE_FrameworkContext,
  useFetcher,
  useLocation,
  useNavigation,
  useSearchParams,
} from 'react-router';
import { z } from 'zod';
import { LoginForm } from '~/components/login-form';
import { PasswordRecovery } from '~/components/password-recovery';
import { sessionContext } from '~/context';
import { getLoginAuth } from '~/lib/auth.server';
import { forwardAuthCookies } from '~/lib/auth-cookies.server';
import { authFormError, submitLogin, useAuthReturnPath } from '~/lib/auth-form';
import { timePasswordLogin } from '~/lib/login-timing.server';
import { getRedirectTarget } from '~/lib/redirect';
import { loginSchema } from '~/lib/validations/auth';
import type { Route } from './+types/login';

// biome-ignore lint/correctness/noEmptyPattern: react router default
export const meta = ({}: Route.MetaArgs) => [
  { title: 'Promptly' },
  { name: 'referrer', content: 'no-referrer' },
  {
    name: 'description',
    content: 'Login | The prompt CMS for teams building with AI',
  },
];

export const loader = async ({ request, context }: Route.LoaderArgs) => {
  const session = context.get(sessionContext);
  if (session?.user) {
    const url = new URL(request.url);
    const target = getRedirectTarget(url.searchParams.get('redirectTo'));
    return redirect(target);
  }
  return null;
};

export const clientAction = submitLogin;

export const action = async ({ request, context }: Route.ActionArgs) => {
  const startMs = performance.now();
  const formData = await request.formData();
  const bodyMs = performance.now() - startMs;
  const redirectTo = formData.get('redirectTo');
  const target = getRedirectTarget(redirectTo);
  const rawData = {
    email: formData.get('email'),
    password: formData.get('password'),
  };

  const result = loginSchema.safeParse(rawData);

  if (!result.success) {
    return data(
      { errors: z.flattenError(result.error).fieldErrors },
      { status: 400 },
    );
  }

  const auth = getLoginAuth(context);

  try {
    const response = await timePasswordLogin(request, startMs, bodyMs, () =>
      auth.api.signInEmail({
        body: {
          email: result.data.email,
          password: result.data.password,
        },
        asResponse: true,
      }),
    );

    if (response.status === 429)
      return authFormError(
        'Too many attempts. Please wait and try again.',
        429,
      );
    if (!response.ok && response.status < 500)
      return authFormError('Invalid email or password.', 400);
    if (!response.ok || !response.headers.getSetCookie().length)
      return authFormError('Sign-in is unavailable. Please try again.');

    return redirect(target, {
      headers: forwardAuthCookies(response),
    });
  } catch {
    return authFormError('Sign-in is unavailable. Please try again.');
  }
};

// Download public scripts before the login response adds session cookies.
// React Router still runs the modules and loads data after sign-in.
const DashboardImports = ({ includeModules }: { includeModules: boolean }) => {
  const framework = useContext(UNSAFE_FrameworkContext);
  if (!framework) return null;

  const { routes } = framework.manifest;
  const imports = new Set<string>();
  let route = routes['routes/dashboard'];
  while (route && !framework.routeModules[route.id]) {
    for (const href of route.imports ?? []) {
      imports.add(href);
    }
    if (includeModules && /^\/assets\/[\w.-]+\.js$/.test(route.module)) {
      imports.add(route.module);
    }
    route = route.parentId ? routes[route.parentId] : undefined;
  }
  return Array.from(imports, (href) => (
    <link key={href} rel="modulepreload" href={href} />
  ));
};

const Login = () => {
  const fetcher = useFetcher();
  const navigation = useNavigation();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode');
  const { state } = useLocation();
  const redirectTo = useAuthReturnPath(searchParams.get('redirectTo'));
  const dashboard = getRedirectTarget(redirectTo) === '/dashboard';
  const [passwordStarted, setPasswordStarted] = useState(false);
  const saveData = (
    globalThis.navigator as Navigator & { connection?: { saveData?: boolean } }
  )?.connection?.saveData;
  // Only speculate before submit if we know Data Saver is off.
  const preloadDashboard =
    dashboard &&
    ((passwordStarted && saveData === false) ||
      (fetcher.state === 'submitting' && !saveData));
  const preloadModules =
    fetcher.state === 'submitting' && saveData === false && navigator.onLine;
  const openingDashboard =
    fetcher.state === 'loading' &&
    navigation.location?.pathname === '/dashboard';

  return (
    <div className="bg-muted flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        {mode === 'forgot' || mode === 'reset' ? (
          <PasswordRecovery
            key={mode}
            reset={mode === 'reset'}
            token={searchParams.get('error') ? null : searchParams.get('token')}
            redirectTo={redirectTo}
          />
        ) : (
          <>
            {/* Include the default destination in React Router's initial route
                discovery without fetching dashboard data before sign-in. */}
            {dashboard && (
              <Link to="/dashboard" hidden discover="render" prefetch="none">
                Dashboard
              </Link>
            )}
            {(preloadDashboard || openingDashboard) && (
              <DashboardImports includeModules={preloadModules} />
            )}
            {state?.passwordUpdated && (
              <p role="status" className="mb-4 text-center text-sm">
                Password updated. Sign in with your new password.
              </p>
            )}
            <LoginForm
              fetcher={fetcher}
              openingDashboard={dashboard && openingDashboard}
              onPasswordInput={
                dashboard && !passwordStarted && saveData === false
                  ? () => setPasswordStarted(true)
                  : undefined
              }
              redirectTo={redirectTo}
              authError={searchParams.get('error')}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default Login;
