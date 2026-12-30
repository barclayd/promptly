import { isMarketingPath, type ToolPath, toolPaths } from './marketing';

export const cookieName = 'promptly_entry';
export const consentSeconds = 7 * 86400;
const partners = {
  'github.com': 'github',
  'npmjs.com': 'npm',
  'skills.sh': 'skills',
  'n8n.io': 'n8n',
  'vercel.com': 'vercel',
  'linkedin.com': 'linkedin',
  'reddit.com': 'reddit',
  'news.ycombinator.com': 'hacker-news',
  'registry.modelcontextprotocol.io': 'mcp-registry',
  'glama.ai': 'glama',
  'cursor.com': 'cursor',
  'claude.ai': 'claude',
  'chatgpt.com': 'chatgpt',
  'chat.openai.com': 'chatgpt',
  'perplexity.ai': 'perplexity',
  'copilot.microsoft.com': 'copilot',
  'gemini.google.com': 'gemini',
  'bing.com': 'bing',
  'docs.promptlycms.com': 'docs',
  'app.promptlycms.com': 'app',
} as const;
const services = Object.values(partners);
const channels = [
  'organic',
  'campaign',
  'referral',
  'direct',
  ...services,
  'agency',
  'newsletter',
] as const;

export const acquisitionSource = (referrer: string, search: string) => {
  const params = new URLSearchParams(search);
  const source = params.get('utm_source');
  // Some assistants use their website address in the source tag.
  const tag = source === 'chatgpt.com' ? 'chatgpt' : source;
  const campaign = [...services, 'agency', 'newsletter'].find(
    (value) => value === tag,
  );
  if (campaign) return campaign;
  if (['utm_medium', 'gclid', 'msclkid'].some((key) => params.has(key))) {
    return 'campaign';
  }
  if (!URL.canParse(referrer)) return 'direct';
  const url = new URL(referrer);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'direct';
  const host = url.hostname.replace(/^www\./, '');
  if (Object.hasOwn(partners, host))
    return partners[host as keyof typeof partners];
  return [
    'google.com',
    'google.co.uk',
    'duckduckgo.com',
    'search.yahoo.com',
  ].includes(host)
    ? 'organic'
    : 'referral';
};

// The cookie is untrusted. Accept only the known channel and public path.
// Never store query strings, free text, or the original referrer.
export const readConsent = (cookies: string) => {
  const matches = cookies
    .split(';')
    .map((s) => s.trim())
    .filter((part) => part.startsWith(`${cookieName}=`));
  if (matches.length !== 1) return null;
  const value = matches[0].slice(cookieName.length + 1);
  const [channel, path, expiry, candidate, extra] = value.split(':');
  const source = channels.find((name) => name === channel);
  if (!source || !isMarketingPath(path) || extra !== undefined) return null;

  // Older preferences only cover the entry and workspace measurement.
  const entry = { source, path };
  if (expiry === undefined) return { entry, expires: null, tool: null };
  const expires = Number(expiry);
  const now = Math.floor(Date.now() / 1000);
  if (
    !/^\d{10}$/.test(expiry) ||
    expires <= now ||
    expires > now + consentSeconds
  )
    return null;
  const tool = toolPaths.find((item) => item === candidate);
  if (candidate !== undefined && !tool) return null;
  return { entry, expires, tool: tool ?? null };
};

export const readEntry = (cookies: string) =>
  readConsent(cookies)?.entry ?? null;

export const readSignupTool = (cookies: string): ToolPath | null =>
  readConsent(cookies)?.tool ?? null;
