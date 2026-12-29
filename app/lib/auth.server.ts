import { apiKey } from '@better-auth/api-key';
import { betterAuth } from 'better-auth';
import { organization } from 'better-auth/plugins';
import { CamelCasePlugin, Kysely } from 'kysely';
import { D1Dialect } from 'kysely-d1';
import type { RouterContextProvider } from 'react-router';
import { cloudflareContext } from '~/context';
import { trialStripe } from '~/plugins/trial-stripe';
import { recordToolSignup } from './acquisition.server';
import { recordLoginQuery } from './login-timing.server';
import { confirmDeletion, trackLogout } from './logout.server';
import { getActiveOrganization } from './org.server';
import { hashPassword, verifyPassword } from './password.server';
import { isValidRedirectPath } from './redirect';

type Database = Record<string, string>;

// OAuth also trusts the provider's origin. A recovery link must always
// return to this app's password form, even for direct API requests.
export const getRecoveryLink = (url: string) => {
  const link = new URL(url);
  const requested = URL.parse(link.searchParams.get('callbackURL') ?? '', link);
  const callback = new URL('/login?mode=reset', link);
  const target = requested?.searchParams.get('redirectTo');
  if (
    requested?.origin === link.origin &&
    target &&
    isValidRedirectPath(target)
  )
    callback.searchParams.set('redirectTo', target);
  link.searchParams.set('callbackURL', callback.href);
  return link.href;
};

const sendRecoveryEmail = async (key: string, email: string, url: string) => {
  try {
    const { Resend } = await import('~/emails/delivery.server');
    const { error } = await new Resend(key).emails.send({
      from: 'Promptly <hello@info.promptlycms.com>',
      to: email,
      subject: 'Reset your Promptly password',
      text: `Use this link to reset your Promptly password within one hour.\n\n${getRecoveryLink(url)}\n\nIf you did not request a reset, you can ignore this email.`,
    });
    if (error) console.error('Password reset email delivery failed');
  } catch {
    console.error('Password reset email delivery failed');
  }
};

const createAuth = (ctx: Readonly<RouterContextProvider>, joins: boolean) => {
  const baseURL = ctx.get(cloudflareContext).env.BETTER_AUTH_URL;
  const resendApiKey = ctx.get(cloudflareContext).env.RESEND_API_KEY;

  const db = ctx.get(cloudflareContext).env.promptly;
  const kvCache = ctx.get(cloudflareContext).env.AUTH_CACHE;

  return betterAuth({
    hooks: { before: trackLogout },
    secondaryStorage: {
      get: async (key) => {
        const val = await kvCache.get(key);
        return val ?? null;
      },
      set: async (key, value, ttl) => {
        await kvCache.put(key, value, {
          expirationTtl: Math.max(ttl ?? 60, 60), // KV minimum 60s
        });
      },
      delete: async (key) => {
        await kvCache.delete(key);
        confirmDeletion(key);
      },
      getAndDelete: async (key) => {
        const val = await kvCache.get(key);
        if (val !== null) await kvCache.delete(key);
        return val;
      },
      // ponytail: KV has no atomic increment; read-modify-write is fine for
      // best-effort rate-limit counters. Move to a Durable Object if it must be exact.
      increment: async (key, ttl) => {
        const next = Number((await kvCache.get(key)) ?? 0) + 1;
        await kvCache.put(key, String(next), {
          expirationTtl: Math.max(ttl, 60),
        });
        return next;
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user, endpoint) => {
            const headers = endpoint?.headers ?? endpoint?.request?.headers;
            await recordToolSignup(db, user, headers?.get('cookie') ?? '');
          },
        },
      },
      session: {
        create: {
          before: async (session, endpoint) => {
            // Only the password form calls signInEmail internally. Leave the
            // public API, sign-up and OAuth session flows unchanged.
            if (endpoint?.path !== '/sign-in/email' || endpoint.request) return;
            const org = await getActiveOrganization(db, session.userId, null);
            if (!org) return;
            return {
              data: { ...session, activeOrganizationId: org.organizationId },
            };
          },
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days
      updateAge: 60 * 60 * 4, // refresh session every 4 hours
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60, // 5 minutes — session validated from cookie, not DB
      },
    },
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      // The auth instance outlives individual requests. Use the active
      // request's lifetime and leave mail delivery off the response path.
      sendResetPassword: resendApiKey
        ? async ({ user, url }) => {
            const { waitUntil } = await import('cloudflare:workers');
            waitUntil(sendRecoveryEmail(resendApiKey, user.email, url));
          }
        : undefined,
      password: {
        hash: hashPassword,
        verify: verifyPassword,
      },
    },
    baseURL,
    onAPIError: {
      errorURL: `${baseURL}/login`,
    },
    trustedOrigins: [baseURL, 'https://appleid.apple.com'],
    socialProviders: {
      google: {
        clientId: ctx.get(cloudflareContext).env.GOOGLE_CLIENT_ID,
        clientSecret: ctx.get(cloudflareContext).env.GOOGLE_CLIENT_SECRET,
      },
      apple: {
        clientId: ctx.get(cloudflareContext).env.APPLE_CLIENT_ID,
        clientSecret: ctx.get(cloudflareContext).env.APPLE_CLIENT_SECRET,
      },
      github: {
        clientId: ctx.get(cloudflareContext).env.GITHUB_CLIENT_ID,
        clientSecret: ctx.get(cloudflareContext).env.GITHUB_CLIENT_SECRET,
      },
    },
    secret: ctx.get(cloudflareContext).env.BETTER_AUTH_SECRET,
    database: {
      db: new Kysely<Database>({
        dialect: new D1Dialect({
          database: db,
        }),
        plugins: [new CamelCasePlugin()],
        log: joins ? recordLoginQuery : undefined,
      }),
      type: 'sqlite',
    },
    advanced: {
      database: {
        // ponytail: 1.7 introspects sqlite_master on boot; D1 rejects it with SQLITE_AUTH.
        validateSchema: false,
        joins,
      },
    },
    plugins: [
      apiKey({
        defaultPrefix: 'promptly_',
        enableMetadata: true,
        references: 'organization',
        rateLimit: {
          enabled: false,
        },
        startingCharactersConfig: {
          // Store prefix (9 chars) + 4 unique characters = 13 total
          charactersLength: 13,
        },
      }),
      trialStripe({
        stripeSecretKey: ctx.get(cloudflareContext).env.STRIPE_SECRET_KEY,
        stripeWebhookSecret:
          ctx.get(cloudflareContext).env.STRIPE_WEBHOOK_SECRET,
        trial: { days: 14, plan: 'pro' },
        freePlan: {
          name: 'free',
          limits: { prompts: 3, teamMembers: 1, apiCalls: 5000 },
        },
        plans: [
          {
            name: 'pro',
            priceId: ctx.get(cloudflareContext).env.STRIPE_PRICE_ID,
            limits: { prompts: -1, teamMembers: 5, apiCalls: 50000 },
          },
          {
            name: 'enterprise',
            priceId: 'enterprise_placeholder',
            limits: { prompts: -1, teamMembers: -1, apiCalls: -1 },
          },
        ],
        hooks: {
          async onSubscriptionChange(userId, plan, status) {
            if (status !== 'active' || plan === 'free') return;

            const db = ctx.get(cloudflareContext).env.promptly;

            // Find the user's org
            const member = await db
              .prepare(
                'SELECT organization_id FROM member WHERE user_id = ? LIMIT 1',
              )
              .bind(userId)
              .first<{ organization_id: string }>();
            if (!member) return;

            const orgId = member.organization_id;

            // Find pending upgrade_requests for this org
            const pending = await db
              .prepare(
                `SELECT ur.id, ur.requester_user_id, u.name, u.email
                 FROM upgrade_request ur JOIN user u ON u.id = ur.requester_user_id
                 WHERE ur.organization_id = ? AND ur.status = 'pending'`,
              )
              .bind(orgId)
              .all<{
                id: string;
                requester_user_id: string;
                name: string;
                email: string;
              }>();

            if (!pending.results?.length) return;

            // Get org name
            const org = await db
              .prepare('SELECT name FROM organization WHERE id = ?')
              .bind(orgId)
              .first<{ name: string }>();

            const now = Date.now();

            // Mark all as fulfilled
            await db
              .prepare(
                `UPDATE upgrade_request SET status = 'fulfilled', fulfilled_at = ?, updated_at = ? WHERE organization_id = ? AND status = 'pending'`,
              )
              .bind(now, now, orgId)
              .run();

            // Send confirmation emails (deduplicated by email)
            if (!resendApiKey) return;

            const { render, Resend, UpgradeConfirmedEmail } = await import(
              '~/emails/delivery.server'
            );
            const resend = new Resend(resendApiKey);
            const seenEmails = new Set<string>();

            for (const req of pending.results) {
              if (seenEmails.has(req.email)) continue;
              seenEmails.add(req.email);

              try {
                const emailHtml = await render(
                  UpgradeConfirmedEmail({
                    requesterName: req.name ?? 'there',
                    workspaceName: org?.name ?? 'Your workspace',
                    dashboardUrl: `${baseURL}/dashboard`,
                  }),
                );

                await resend.emails.send({
                  from: 'Promptly <hello@info.promptlycms.com>',
                  to: req.email,
                  subject: 'Your workspace has been upgraded to Pro',
                  html: emailHtml,
                });
              } catch (error) {
                console.error(
                  'Failed to send upgrade confirmation email:',
                  error,
                );
              }
            }
          },
        },
      }),
      organization({
        invitationExpiresIn: 3600 * 24 * 14, // 14 days
        async sendInvitationEmail(data) {
          // Skip email sending if no API key is configured
          if (!resendApiKey) {
            console.log('Resend API key not configured, skipping email');
            console.log('Invitation link:', `${baseURL}/invite/${data.id}`);
            return;
          }

          const inviteLink = `${baseURL}/invite/${data.id}`;

          try {
            const { render, Resend, InvitationEmail } = await import(
              '~/emails/delivery.server'
            );
            const resend = new Resend(resendApiKey);
            const emailHtml = await render(
              InvitationEmail({
                inviterName: data.inviter.user.name ?? 'A team member',
                inviterEmail: data.inviter.user.email,
                organizationName: data.organization.name,
                role: data.role,
                inviteLink,
              }),
            );

            await resend.emails.send({
              from: 'Promptly <hello@info.promptlycms.com>',
              to: data.email,
              subject: `${data.inviter.user.name} invited you to join ${data.organization.name} on Promptly`,
              html: emailHtml,
            });
          } catch (error) {
            console.error('Failed to send invitation email:', error);
            // Don't throw - we still want the invitation to be created
          }
        },
      }),
    ],
  });
};

const cacheAuth = (joins: boolean) => {
  let cached:
    | { secret: string; auth: ReturnType<typeof createAuth> }
    | undefined;

  return (ctx: Readonly<RouterContextProvider>) => {
    const secret = ctx.get(cloudflareContext).env.BETTER_AUTH_SECRET;
    if (!cached || cached.secret !== secret) {
      cached = { secret, auth: createAuth(ctx, joins) };
    }
    return cached.auth;
  };
};

export const getAuth = cacheAuth(false);

// Fetch the user and linked accounts together only for password login.
// Organisation joins read every member before applying the requested limit.
export const getLoginAuth = cacheAuth(true);
