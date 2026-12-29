export const sharingOrigin = 'https://app.promptlycms.com';
// Router matching accepts mixed case and percent-encoded route names.
// Always drop the session, even for noncanonical links to these public routes.
export const isPublicSharing = (path: string) => {
  const segment = path.split('/', 2)[1];
  if (!segment) return false;
  try {
    return /^(review|collections|embed)(?:\.data)?$/i.test(
      decodeURIComponent(segment),
    );
  } catch {
    return false;
  }
};

export const sharingResponse = (
  path: string,
  response: Response,
  method: string,
) => {
  const headers = new Headers(response.headers);
  const canIndex =
    response.status === 200 &&
    (method === 'GET' || method === 'HEAD') &&
    ((/^\/collections(?:\/[\w-]+)?$/.test(path) &&
      headers.get('content-type')?.includes('text/html')) ||
      (path === '/collections/sitemap.xml' &&
        headers.get('content-type')?.includes('application/xml')));
  if (!canIndex) headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Cache-Control', 'private, no-store');
  const embed = response.status === 200 && /^\/embed\/[\w-]+\/\d+$/.test(path);
  headers.set(
    'Content-Security-Policy',
    embed
      ? "frame-ancestors https: http://localhost:* http://127.0.0.1:*; form-action 'none'; base-uri 'none'"
      : "frame-ancestors 'none'; base-uri 'none'",
  );
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
};
