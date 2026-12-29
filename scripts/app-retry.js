// Appended to the fallback copy of React Router's full client manifest.
// Use the original stream, including the authenticated page's loader data.
export const start = async (ids, inlineStyles) => {
  const context = window.__reactRouterContext;
  if (!context?.stream || window.__reactRouterDataRouter) return;
  const manifest = window.__reactRouterManifest;
  if (inlineStyles) manifest.routes.root.css = [];

  // Match <Scripts> when Vite splits client actions out of route modules.
  const modules = await Promise.all(
    ids.map(async (id) => {
      const route = manifest.routes[id];
      const urls = [
        route.clientActionModule,
        route.clientLoaderModule,
        route.clientMiddlewareModule,
        route.hydrateFallbackModule,
        route.module,
      ].filter(Boolean);
      const parts = await Promise.all(urls.map((url) => import(url)));
      return [id, parts.length === 1 ? parts[0] : Object.assign({}, ...parts)];
    }),
  );
  // Future navigations must also use the retry graph. Lazy manifest patches
  // would reintroduce the original URLs and a second instance of React.
  context.routeDiscovery = { mode: 'initial' };
  window.__reactRouterRouteModules = Object.fromEntries(modules);
  await import(manifest.entry.module);
};
