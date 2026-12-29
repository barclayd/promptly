# Deployment

## Deployment Architecture

The application is split across two Cloudflare services:

| Service | URL | Platform | Purpose |
|---------|-----|----------|---------|
| **App** | https://app.promptlycms.com | Cloudflare Workers | Authenticated app, dynamic content |
| **Landing Page** | https://promptlycms.com | Cloudflare Pages | Marketing site, prerendered static HTML |

**Cloudflare Project Names:**
- Workers: `promptly`
- Pages: `promptly-landing-pages`

## Quick Deploy (Both Services)

Run the checks below and build the Worker and Pages export from the same commit. Cloudflare Workers Builds deploys the Worker when the pull request merges to main. Verify the production build, then follow the Pages rollout below.

## App Deployment (Workers)

### Pre-Deployment Checklist
1. `bun run lint` - fix any errors
2. `bun run typecheck` - fix any type errors
3. `bun run test:e2e` - ensure tests pass (dev server must be running)

### App script recovery

The production build writes an inventory of the current fingerprinted JavaScript and CSS to `build/client/app-assets.json`. On main, Workers Builds checks the previous production inventory and keeps missing files for one more release. It verifies each file against the previous SHA-256 digest before writing it. The first deployment creates the inventory. If production is unreachable, check build warnings for skipped assets. Local builds and previews use only local files.

A failed startup module gets one fresh set of imports from `/app-retry/`. These scripts use the same loader stream as the original document. Keep them outside `/assets/` so the Pages export stays separate. With local end-to-end fixtures installed, test the production build in two terminals.

```bash
# Terminal 1
bun run build
bunx wrangler dev --local --port 8787 --var BETTER_AUTH_URL:http://localhost:8787

# Terminal 2
bun scripts/check-app-startup.ts
```

### Manual Worker deployment

Use this fallback only if the automatic deployment is unavailable.

```bash
bun run build
bunx wrangler deploy --keep-vars
```

### Post-Deployment Verification
1. Test login flow at https://app.promptlycms.com/login
2. Test Google SSO
3. Check Cloudflare Worker logs for errors

## Landing Page Deployment (Pages)

The public route list in `app/lib/marketing.ts` drives the static export, sitemap and preview checks. Use the local production build as the source. The deployed website already contains processed HTML.

The export uses [uv](https://docs.astral.sh/uv/) to run `scripts/subset-inter.py`. Install uv on the machine running `bun run prerender`. The first run downloads the pinned FontTools and Brotli packages. The Worker build only needs the existing Bun toolchain.

```bash
# Terminal 1
bun run build
bunx wrangler dev --port 8787

# Terminal 2, once the Worker is ready
bun run prerender
bunx wrangler@4.131.1 pages dev "$PWD/build/landing-pages" --cwd "$(mktemp -d)" --port 8788 --inspector-port 9233

# Terminal 3, once the Pages preview is ready
bun run scripts/check-landing.ts
```

### Landing Page Files

The export recreates `build/landing-pages/` with HTML for each public URL, a top-level 404, sitemap, robots file, favicon, manifest, fonts and hashed assets. The tracked `landing-pages/` directory supplies source files for the export.

Each page retries failed startup imports once using fresh module URLs under `/assets/retry/`. Healthy loads use the original URLs only. The preview checks exercise both paths.

### Pages rollout

Use the **clean local export** of the current production commit as `PREVIOUS`. Keep it outside the build directory or regenerate it in a separate worktree. Check the commit against the latest production deployment before starting. For a first deploy with no previous site, upload `build/landing-pages` directly.

```bash
bun scripts/stage-landing.ts "$PREVIOUS"
bunx wrangler pages deploy build/landing-stage --project-name=promptly-landing-pages --branch=main

# Confirm the new asset URLs printed above return the expected files on promptlycms.com.
bunx wrangler pages deploy build/landing-release --project-name=promptly-landing-pages --branch=main
```

The first upload adds the new scripts, styles and fonts while serving the previous HTML. The second switches HTML and keeps the previous assets available for visitors who already received that HTML. Save the clean `build/landing-pages` export for the next rollout. Using either combined directory as input would accumulate old assets.

The homepage revalidates its ETag. Fingerprinted assets and fonts are cached for a year. Check `landing-pages/_headers` before changing these rules.

The export generates a shared stylesheet from the public HTML and the source files in `scripts/public-styles.ts`. Include any new components that add classes after hydration in that list. The export also generates a smaller Inter font from the page text and landing demos. Other supported characters use the original font. The preview check verifies both font paths and the homepage module preloads.

The Worker handles the Cloudflare route `http://www.promptlycms.com/*`. Keep this route limited to that host and scheme. Confirm all three domain variants redirect directly to the HTTPS apex with the original path and query. See the search checklist in `docs/seo.md`.

## Database Migrations

```bash
# Apply migrations to production
bunx wrangler d1 migrations apply promptly --remote

# Apply migrations to local dev
bunx wrangler d1 migrations apply promptly --local
```

## Environment Variables

### Required for Workers
| Variable | Value | Notes |
|----------|-------|-------|
| `BETTER_AUTH_URL` | `https://app.promptlycms.com` | No trailing slash, no leading spaces |
| `GOOGLE_CLIENT_ID` | From Google Console | OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | From Google Console | OAuth client secret |
| `STRIPE_SECRET_KEY` | From Stripe Dashboard | `sk_test_...` or `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | From Stripe CLI or Dashboard | `whsec_...` |

### OAuth Configuration (Google Console)
- Authorized redirect URI: `https://app.promptlycms.com/api/auth/callback/google`

## Common Deployment Issues

### OAuth redirect_uri mismatch
- **Cause**: `BETTER_AUTH_URL` has wrong value or extra spaces
- **Fix**: Check env var in Cloudflare dashboard, ensure exact match with Google Console

### Cookies not being set
- **Cause**: Usually means auth actually failed (check logs)
- **Fix**: Check Better Auth logs for the real error (often password-related)

### Landing page shows old content
- **Cause**: Pre-rendered from old build or cached at edge
- **Fix**: Rebuild, re-run `bun run prerender` from local wrangler dev, then redeploy Pages

### Landing page blank / text invisible / dark mode broken
- **Cause**: Pre-rendered HTML has broken `<script>` tags (e.g. Cloudflare Rocket Loader mangled the `type` attributes)
- **Fix**: Ensure Rocket Loader is **disabled** in Cloudflare dashboard (Speed > Optimization). Re-prerender from local wrangler dev (never from production) and redeploy Pages

### Wrangler pages deploy fails
- **Cause**: Wrong project name or not authenticated
- **Fix**: Run `bunx wrangler login` and verify project name is `promptly-landing-pages`

