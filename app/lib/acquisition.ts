import { isMarketingPath } from './marketing';

export const cookieName = 'promptly_entry';
const channels = ['organic', 'campaign', 'referral', 'direct'] as const;

export const acquisitionSource = (referrer: string, search: string) => {
  const params = new URLSearchParams(search);
  if (['utm_medium', 'gclid', 'msclkid'].some((key) => params.has(key))) {
    return 'campaign';
  }
  if (!URL.canParse(referrer)) return 'direct';
  const url = new URL(referrer);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'direct';
  const host = url.hostname.replace(/^www\./, '');
  return [
    'google.com',
    'google.co.uk',
    'bing.com',
    'duckduckgo.com',
    'search.yahoo.com',
  ].includes(host)
    ? 'organic'
    : 'referral';
};

// The cookie is untrusted. Accept only the known channel and public path.
// Never store query strings, free text, or the original referrer.
export const readEntry = (cookies: string) => {
  const matches = cookies
    .split(';')
    .map((s) => s.trim())
    .filter((part) => part.startsWith(`${cookieName}=`));
  if (matches.length !== 1) return null;
  const value = matches[0].slice(cookieName.length + 1);
  const [channel, path, rest] = value.split(':');
  const source = channels.find((name) => name === channel);
  return source && isMarketingPath(path) && rest === undefined
    ? { source, path }
    : null;
};
