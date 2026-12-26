import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { newPasswordSchema } from '~/lib/validations/auth';

type Props = {
  reset: boolean;
  token: string | null;
  redirectTo: string | null;
};

export const PasswordRecovery = ({ reset, token, redirectTo }: Props) => {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [expired, setExpired] = useState(reset && !token);
  const [error, setError] = useState('');
  const target = redirectTo
    ? `redirectTo=${encodeURIComponent(redirectTo)}`
    : '';
  const login = target ? `/login?${target}` : '/login';
  const recovery = (mode: string) =>
    `/login?mode=${mode}${target ? `&${target}` : ''}`;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    if (reset) {
      const result = newPasswordSchema.safeParse(password);
      if (!result.success) return setError(result.error.issues[0].message);
      if (form.get('confirmPassword') !== password)
        return setError('Passwords do not match');
    }

    setPending(true);
    setError('');
    try {
      const endpoint = reset ? 'reset-password' : 'request-password-reset';
      const response = await fetch(`/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify(
          reset
            ? { token, newPassword: password }
            : {
                email: form.get('email'),
                redirectTo: new URL(recovery('reset'), window.location.origin)
                  .href,
              },
        ),
      });
      const result = (await response.json()) as {
        code?: string;
        status?: boolean;
      };
      if (!response.ok || !result.status) {
        if (reset && result.code === 'INVALID_TOKEN') return setExpired(true);
        if (response.status === 429)
          return setError('Too many attempts. Please wait and try again.');
        return setError(
          'Password reset is unavailable. Please try again later.',
        );
      }
      if (reset) {
        await navigate(login, {
          replace: true,
          state: { passwordUpdated: true },
        });
      } else {
        setSent(true);
      }
    } catch {
      setError(
        'Could not reach Promptly. Check your connection and try again.',
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Card className="mx-auto max-w-sm">
      <CardContent>
        <FieldGroup>
          <h1 className="text-center text-2xl font-bold">
            {sent
              ? 'Check your email'
              : reset
                ? 'Reset your password'
                : 'Forgot your password?'}
          </h1>
          {expired ? (
            <p role="alert" className="text-sm text-muted-foreground">
              This link is invalid or has expired.{' '}
              <Link className="underline" to={recovery('forgot')} replace>
                Request a new link
              </Link>
            </p>
          ) : sent ? (
            <p role="status" className="text-sm text-muted-foreground">
              If an account matches that email address, you’ll receive a link to
              reset your password.
            </p>
          ) : (
            <form method="post" onSubmit={submit}>
              <FieldGroup>
                {reset ? (
                  <>
                    <Field>
                      <FieldLabel htmlFor="password">New password</FieldLabel>
                      <Input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="confirmPassword">
                        Confirm password
                      </FieldLabel>
                      <Input
                        id="confirmPassword"
                        name="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        required
                      />
                    </Field>
                  </>
                ) : (
                  <Field>
                    <FieldLabel htmlFor="email">Email</FieldLabel>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                    />
                  </Field>
                )}
                {error && (
                  <p role="alert" className="text-destructive text-sm">
                    {error}
                  </p>
                )}
                <Button type="submit" disabled={pending}>
                  {pending
                    ? 'Please wait…'
                    : reset
                      ? 'Save new password'
                      : 'Send reset link'}
                </Button>
              </FieldGroup>
            </form>
          )}
          <Link className="text-center text-sm underline" to={login} replace>
            Back to login
          </Link>
        </FieldGroup>
      </CardContent>
    </Card>
  );
};
