import { isbot } from 'isbot';
import { renderToReadableStream } from 'react-dom/server';
import type { EntryContext, RouterContextProvider } from 'react-router';
import { ServerRouter } from 'react-router';
import { guardAppStartup } from '~/lib/app-startup.server';
import { dashboardTimingContext } from '~/lib/dashboard-timing.server';
import { getRedirectTarget } from '~/lib/redirect';
import appStyles from './app.css?inline';

const withLoginRoutes = (
  request: Request,
  context: EntryContext,
): EntryContext => {
  const { manifest, staticHandlerContext, routeDiscovery } = context;
  if (
    routeDiscovery.mode !== 'lazy' ||
    !staticHandlerContext.matches.some(
      ({ route }) => route.id === 'routes/auth/login',
    )
  ) {
    return context;
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('mode');
  if (
    mode === 'forgot' ||
    mode === 'reset' ||
    getRedirectTarget(searchParams.get('redirectTo')) !== '/dashboard'
  ) {
    return context;
  }

  // React Router spreads the manifest into a partial copy for <Scripts>.
  // Add just the missing dashboard metadata when that copy is serialised.
  // A deploy can change /__manifest between displaying and submitting login.
  const loginManifest = {
    ...manifest,
    toJSON(this: EntryContext['manifest']) {
      const routes = { ...this.routes };
      let route = manifest.routes['routes/dashboard'];
      while (route && !routes[route.id]) {
        routes[route.id] = route;
        route = route.parentId ? manifest.routes[route.parentId] : undefined;
      }
      return { ...this, routes };
    },
  };
  return { ...context, manifest: loginManifest };
};

const withDashboardStyles = (
  request: Request,
  context: EntryContext,
): EntryContext => {
  const { manifest, staticHandlerContext, routeDiscovery } = context;
  const { root } = manifest.routes;
  if (
    import.meta.env.DEV ||
    routeDiscovery.mode !== 'lazy' ||
    !staticHandlerContext.matches.some(
      ({ route }) => route.id === 'routes/dashboard',
    ) ||
    root?.css?.length !== 1
  ) {
    return context;
  }

  // Other pages have already requested the immutable root stylesheet.
  // A direct dashboard reload may only have seen the inline copy.
  const referrer = request.headers.get('Referer');
  const { origin } = new URL(request.url);
  if (
    referrer?.startsWith(`${origin}/`) &&
    !referrer.startsWith(`${origin}/dashboard`)
  ) {
    return context;
  }

  // Links renders the compiled sheet in the document. Omit its URL from
  // this response's lazy route manifest so hydration won't fetch it again.
  return {
    ...context,
    criticalCss: appStyles,
    manifest: {
      ...manifest,
      routes: { ...manifest.routes, root: { ...root, css: [] } },
    },
  };
};

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  loadContext: RouterContextProvider,
) {
  let shellRendered = false;
  const userAgent = request.headers.get('user-agent');

  const timing = loadContext.get(dashboardTimingContext);
  timing?.mark('renderMs');
  const context = withLoginRoutes(
    request,
    withDashboardStyles(request, routerContext),
  );
  const body = await renderToReadableStream(
    <ServerRouter context={context} url={request.url} />,
    {
      onError(error: unknown) {
        responseStatusCode = 500;
        // Log streaming rendering errors from inside the shell.  Don't log
        // errors encountered during initial shell rendering since they'll
        // reject and get logged in handleDocumentRequest.
        if (shellRendered) {
          console.error(error);
        }
      },
    },
  );
  timing?.mark('shellMs');
  shellRendered = true;

  // Ensure requests from bots and SPA Mode renders wait for all content to load before responding
  // https://react.dev/reference/react-dom/server/renderToPipeableStream#waiting-for-all-content-to-load-for-crawlers-and-static-generation
  if ((userAgent && isbot(userAgent)) || routerContext.isSpaMode) {
    await body.allReady;
  }

  responseHeaders.set('Content-Type', 'text/html');
  return guardAppStartup(
    new Response(body, {
      headers: responseHeaders,
      status: responseStatusCode,
    }),
    context,
  );
}
