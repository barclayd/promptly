// Static assets are served before this Worker. During a rollout a miss may
// mean the page and this request reached different versions of the app.
export const retryMissingAsset = async (method: string, url: URL) => {
  if (
    method !== 'GET' ||
    url.hostname !== 'app.promptlycms.com' ||
    !/^\/(?:assets|app-retry)\/[\w.-]+-[\w-]{8}\.(js|css)$/.test(url.pathname)
  ) {
    return null;
  }

  const headers = new Headers({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  switch (url.search) {
    case '':
      headers.set('Location', '?asset-retry=1');
      break;
    case '?asset-retry=1':
      await new Promise((resolve) => setTimeout(resolve, 500));
      headers.set('Location', '?asset-retry=2');
      break;
    case '?asset-retry=2':
      // A request may still reach the previous Worker after half a second.
      // Keep the same module identity for already open tabs and lazy imports.
      await new Promise((resolve) => setTimeout(resolve, 1500));
      headers.set('Location', '?asset-retry=3');
      break;
    case '?asset-retry=3':
      return new Response('Not Found', { status: 404, headers });
    default:
      return null;
  }
  return new Response(null, { status: 307, headers });
};
