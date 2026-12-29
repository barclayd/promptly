import type { EntryContext } from 'react-router';

// Only the router module contains startup imports. Never replay the document,
// loader stream, actions or form submissions when a dependency fails.
export const guardAppStartup = (response: Response, context: EntryContext) => {
  const { manifest, staticHandlerContext } = context;
  const ids = staticHandlerContext.matches.map(({ route }) => route.id);
  if (
    import.meta.env.DEV ||
    ids.some((id) => id === 'routes/landing' || id.startsWith('marketing/')) ||
    !/^\/assets\/manifest-[\w-]+\.js$/.test(manifest.url)
  )
    return response;

  const url = manifest.url.replace('/assets/', '/app-retry/');
  const inlineStyles = manifest.routes.root?.css?.length === 0;
  const retry = `setTimeout(()=>import('${url}').then(m=>m.start(${JSON.stringify(ids)},${inlineStyles})).catch(()=>console.error('App scripts unavailable')),1500)`;
  const entry = `import(${JSON.stringify(manifest.entry.module)})`;
  let source = '';
  return new HTMLRewriter()
    .on('script[type="module"][async]:not([src])', {
      element(element) {
        // Static imports reject before the module body can execute.
        element.setAttribute('onerror', retry);
      },
      text(chunk) {
        // The entry is a dynamic import, so handle its promise separately.
        // Buffer only this inline module, even if an import spans chunks.
        source += chunk.text;
        if (chunk.lastInTextNode) {
          chunk.replace(
            source.replace(entry, () => `${entry}.catch(()=>${retry})`),
            { html: true },
          );
          source = '';
        } else chunk.remove();
      },
    })
    .transform(response);
};
