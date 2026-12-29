import { cloudflareContext } from '~/context';
import { listedCollections } from '~/lib/collections.server';
import { sharingOrigin } from '~/lib/sharing-paths';
import type { Route } from './+types/collections.sitemap';
export const loader = async ({ context }: Route.LoaderArgs) => {
  const list = await listedCollections(
    context.get(cloudflareContext).env.promptly,
  );
  const urls = ['', ...list.map(({ id }) => `/${encodeURIComponent(id)}`)].map(
    (s) => `<url><loc>${sharingOrigin}/collections${s}</loc></url>`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
