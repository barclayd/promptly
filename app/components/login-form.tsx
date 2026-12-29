import { useCallback, useEffect, useRef, useState } from 'react';
import type { FetcherWithComponents } from 'react-router';
import { NavLink } from 'react-router';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { startLogin, watchLoginForm } from '~/lib/login-experience';
import { getRedirectTarget, isValidRedirectPath } from '~/lib/redirect';
import { cn } from '~/lib/utils';

type ActionData = {
  errors: {
    form?: string[];
    email?: string[];
    password?: string[];
  };
};

interface LoginFormProps extends React.ComponentProps<'div'> {
  fetcher: FetcherWithComponents<ActionData>;
  openingDashboard: boolean;
  onPasswordInput?: () => void;
  redirectTo?: string | null;
  authError?: string | null;
}

// Give password managers time to submit immediately. Starting the shared
// scripts first can queue the login response behind them on slow links.
const watchPassword = (input: HTMLInputElement, preload: () => void) => {
  let timer: number | undefined;
  const warm = () => {
    if (navigator.onLine && input.value) preload();
  };
  const changed = (event?: Event) => {
    window.clearTimeout(timer);
    if (!navigator.onLine || !input.value) return;
    if (
      event instanceof InputEvent &&
      event.inputType === 'insertText' &&
      event.data?.length === 1
    ) {
      preload();
    } else {
      timer = window.setTimeout(warm, 125);
    }
  };

  // Autofill can finish before hydration.
  changed();
  input.addEventListener('input', changed);
  input.addEventListener('change', changed);
  return () => {
    window.clearTimeout(timer);
    input.removeEventListener('input', changed);
    input.removeEventListener('change', changed);
  };
};

// A second authenticated request on a stalled QUIC connection can
// postpone its next probe. Check a public asset without credentials.
const checkConnection = async (signal?: AbortSignal) => {
  try {
    const response = await fetch('/site.webmanifest', {
      method: 'HEAD',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: signal ?? AbortSignal.timeout(2000),
    });
    return response.ok ? 'ready' : 'failed';
  } catch (error) {
    return error instanceof DOMException && error.name === 'TimeoutError'
      ? 'timeout'
      : 'failed';
  }
};

const reachable = () => !document.hidden && navigator.onLine;

const DashboardLink = () => {
  const pending = useRef<(() => ReturnType<typeof checkConnection>) | null>(
    null,
  );
  const delayDashboardLink = useCallback(
    (node: HTMLParagraphElement | null) => {
      if (!node) return;
      const controller = new AbortController();
      const discard = () => {
        pending.current = null;
        controller.abort();
      };
      const timer = window.setTimeout(() => {
        node.hidden = false;
        const { connection } = navigator as Navigator & {
          connection?: { saveData?: boolean };
        };
        if (
          !reachable() ||
          connection?.saveData !== false ||
          typeof AbortSignal.timeout !== 'function'
        )
          return;

        // Share only a check still in flight. Even a recent response can
        // predate a fresh outage. A click gets its full two-second budget.
        const timeout = window.setTimeout(discard, 2000);
        const check = checkConnection(controller.signal).finally(() => {
          window.clearTimeout(timeout);
          pending.current = null;
          window.removeEventListener('offline', discard);
          document.removeEventListener('visibilitychange', discard);
        });
        window.addEventListener('offline', discard);
        document.addEventListener('visibilitychange', discard);
        pending.current = () => {
          window.clearTimeout(timeout);
          const signal = AbortSignal.timeout(2000);
          signal.addEventListener('abort', () =>
            controller.abort(signal.reason),
          );
          return check;
        };
      }, 5000);
      return () => {
        window.clearTimeout(timer);
        discard();
      };
    },
    [],
  );

  const attempt = useRef(0);
  const [status, setStatus] = useState<
    'waiting' | 'checking' | 'offline' | 'retrying' | 'failed'
  >('waiting');

  const allowOverride = status === 'failed' || status === 'retrying';
  const open = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      (allowOverride && navigator.onLine)
    ) {
      attempt.current++;
      if (status === 'checking' || status === 'retrying') setStatus('waiting');
      return;
    }
    event.preventDefault();
    if (status === 'checking') return;
    const id = ++attempt.current;
    if (!navigator.onLine) {
      setStatus('offline');
      return;
    }

    const link = event.currentTarget;
    const current = () => link.isConnected && id === attempt.current;
    setStatus('checking');
    let result = await (pending.current?.() ?? checkConnection());
    if (!current()) return;

    // Give the original request time to recover. Only a timeout warrants
    // one more check, and the user can override it throughout the wait.
    if (result === 'timeout' && reachable()) {
      setStatus('retrying');
      await new Promise((resolve) => window.setTimeout(resolve, 3500));
      if (!current()) return;
      if (reachable()) result = await checkConnection();
      if (!current()) return;
    }
    if (result === 'ready' && reachable()) {
      window.location.assign(link.href);
      return;
    }
    setStatus(navigator.onLine ? 'failed' : 'offline');
  };

  return (
    <FieldDescription ref={delayDashboardLink} hidden className="text-center">
      {status === 'waiting' && 'Back online? '}
      {status === 'checking' && 'Checking connection… '}
      {status === 'offline' && 'Check your connection and try again. '}
      {status === 'retrying' && 'Still checking your connection… '}
      {status === 'failed' && 'Couldn’t confirm the connection. '}
      <a href="/dashboard" aria-disabled={status === 'checking'} onClick={open}>
        {allowOverride ? 'Open anyway' : 'Open dashboard'}
      </a>
    </FieldDescription>
  );
};

export const LoginForm = ({
  className,
  fetcher,
  openingDashboard,
  onPasswordInput,
  redirectTo,
  authError,
  ...props
}: LoginFormProps) => {
  const errors = fetcher.data?.errors;
  const isSubmitting = fetcher.state !== 'idle';
  const isMcpConnection =
    !!redirectTo &&
    isValidRedirectPath(redirectTo) &&
    redirectTo.split('?')[0] === '/oauth/authorize';

  useEffect(() => {
    if (errors && !errors.form && Object.keys(errors).length > 0) {
      toast.error('Please fix the errors below');
    }
  }, [errors]);

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid p-0 md:grid-cols-2">
          <fetcher.Form
            ref={watchLoginForm}
            onSubmit={
              getRedirectTarget(redirectTo) === '/dashboard'
                ? startLogin
                : undefined
            }
            method="post"
            action="/login"
            className="p-6 md:p-8"
          >
            {redirectTo && (
              <input type="hidden" name="redirectTo" value={redirectTo} />
            )}
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-2xl font-bold">Welcome back</h1>
                <p className="text-muted-foreground text-balance">
                  {isMcpConnection
                    ? 'Sign in to connect your AI app to Promptly'
                    : 'Login to your Promptly account'}
                </p>
              </div>
              {authError ? (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm"
                >
                  <p className="font-medium">
                    {authError === 'account_not_linked'
                      ? 'Use your usual Promptly sign-in method'
                      : 'Sign-in could not be completed'}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {authError === 'account_not_linked'
                      ? 'This provider is not linked to your account. Use your original provider or email and password to continue.'
                      : 'Try again or use another sign-in method.'}
                    {isMcpConnection &&
                      ' Your connection request will continue after you sign in.'}
                  </p>
                </div>
              ) : (
                isMcpConnection && (
                  <p className="text-sm text-muted-foreground">
                    Use the same email and sign-in method you normally use for
                    Promptly. You will review the workspace and permissions
                    before connecting.
                  </p>
                )
              )}
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="user@promptlycms.com"
                  required
                />
                {errors?.email && (
                  <p className="text-destructive text-sm">{errors.email[0]}</p>
                )}
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <NavLink
                    to={
                      redirectTo
                        ? `/login?mode=forgot&redirectTo=${encodeURIComponent(redirectTo)}`
                        : '/login?mode=forgot'
                    }
                    className="ml-auto text-sm underline-offset-2 hover:underline"
                  >
                    Forgot your password?
                  </NavLink>
                </div>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  ref={(input) => {
                    if (!input || !onPasswordInput || isSubmitting) return;
                    return watchPassword(input, onPasswordInput);
                  }}
                  autoComplete="current-password"
                  required
                />
                {errors?.password && (
                  <p className="text-destructive text-sm">
                    {errors.password[0]}
                  </p>
                )}
              </Field>
              {errors?.form && (
                <p role="alert" className="text-destructive text-sm">
                  {errors.form[0]}
                </p>
              )}
              <Field aria-live="polite">
                <Button type="submit" disabled={isSubmitting}>
                  {openingDashboard
                    ? 'Opening dashboard…'
                    : isSubmitting
                      ? 'Logging in...'
                      : 'Login'}
                </Button>
                {openingDashboard && <DashboardLink />}
              </Field>
              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
                Or continue with
              </FieldSeparator>
              <Field className="grid grid-cols-3 gap-4">
                <Button
                  variant="outline"
                  type="submit"
                  disabled={isSubmitting}
                  form="social-apple"
                  className="w-full"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
                      fill="currentColor"
                    />
                  </svg>
                  <span className="sr-only">Login with Apple</span>
                </Button>
                <Button
                  variant="outline"
                  type="submit"
                  disabled={isSubmitting}
                  form="social-google"
                  className="w-full"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                      fill="currentColor"
                    />
                  </svg>
                  <span className="sr-only">Login with Google</span>
                </Button>
                <Button
                  variant="outline"
                  type="submit"
                  disabled={isSubmitting}
                  form="social-github"
                  className="w-full"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
                      fill="currentColor"
                    />
                  </svg>
                  <span className="sr-only">Login with GitHub</span>
                </Button>
              </Field>
              <FieldDescription className="text-center">
                Don&apos;t have an account?{' '}
                <NavLink
                  to={
                    redirectTo
                      ? `/sign-up?redirectTo=${encodeURIComponent(redirectTo)}`
                      : '/sign-up'
                  }
                  className="underline"
                >
                  Sign up
                </NavLink>
              </FieldDescription>
            </FieldGroup>
          </fetcher.Form>
          {/* ponytail: social forms sit outside fetcher.Form — nested <form> is invalid HTML and broke hydration */}
          {['apple', 'google', 'github'].map((provider) => (
            <form
              key={provider}
              id={`social-${provider}`}
              method="post"
              action="/auth/social"
              hidden
            >
              <input type="hidden" name="provider" value={provider} />
              {redirectTo && (
                <input type="hidden" name="redirectTo" value={redirectTo} />
              )}
            </form>
          ))}
          <div className="bg-muted relative hidden md:block">
            <img
              src="https://images.keepfre.sh/app/images/promo.webp"
              alt="Promo for PromptlyCMS"
              className="absolute inset-0 h-full w-full object-cover dark:brightness-[0.4] dark:grayscale"
            />
          </div>
        </CardContent>
      </Card>
      <FieldDescription className="px-6 text-center">
        Read our{' '}
        <a
          href="https://promptlycms.com/terms"
          className="underline"
          target="_blank"
          rel="noreferrer"
        >
          service details
        </a>{' '}
        and{' '}
        <a
          href="https://promptlycms.com/privacy"
          className="underline"
          target="_blank"
          rel="noreferrer"
        >
          privacy information
        </a>
        .
      </FieldDescription>
    </div>
  );
};
