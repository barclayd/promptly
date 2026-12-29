import { useState } from 'react';
import {
  acquisitionSource,
  consentSeconds,
  cookieName,
  readConsent,
  readEntry,
} from '~/lib/acquisition';
import {
  isMarketingPath,
  type MarketingPath,
  marketingOrigin,
  type ToolPath,
  toolPaths,
} from '~/lib/marketing';

const signup = 'https://app.promptlycms.com/sign-up';

const saveConsent = (
  consent: {
    entry: { source: string; path: MarketingPath };
    expires: number;
    tool?: ToolPath;
  } | null,
) => {
  const scope =
    location.origin === marketingOrigin
      ? '; Domain=promptlycms.com; Secure'
      : '';
  const value = consent
    ? [consent.entry.source, consent.entry.path, consent.expires, consent.tool]
        .filter(Boolean)
        .join(':')
    : '';
  // Keep the original deadline when recording a tool, even after a late visit.
  const expires = new Date((consent?.expires ?? 0) * 1000).toUTCString();
  // biome-ignore lint/suspicious/noDocumentCookie: Verify consent synchronously before the entry beacon or a navigation.
  document.cookie = `${cookieName}=${value}; Path=/; SameSite=Lax; Expires=${expires}${scope}`;
};

const measure = (event: 'entry' | 'signup' | 'sales') => {
  // No tracking ID, third party, or request body. A click records intent only.
  if (location.origin === marketingOrigin && readEntry(document.cookie)) {
    navigator.sendBeacon?.(
      `https://app.promptlycms.com/api/marketing/${event}`,
    );
  }
};

const onLinkClick = (event: MouseEvent) => {
  const link = event.target instanceof Element && event.target.closest('a');
  if (!link) return;
  if (link.href === signup) measure('signup');
  if (link.href.startsWith('mailto:') && link.href.includes('sales%20enquiry'))
    measure('sales');
};

const onMount = (node: HTMLInputElement | null) => {
  if (!node) return;
  node.checked = Boolean(readEntry(document.cookie));
  node.disabled = false;
  document.addEventListener('click', onLinkClick);
  const tool = toolPaths.find((path) => path === location.pathname);
  if (!tool) return () => document.removeEventListener('click', onLinkClick);

  // Read the cookie once on the first tool action, never on every keystroke.
  // Recheck it at the moment of use in case another tab opted out or got there first.
  let checked = false;
  const onToolAction = (event: Event) => {
    const target = event.target;
    if (target === node) {
      checked = false;
      return;
    }
    if (checked || !(target instanceof Element)) return;
    if (event.type === 'auxclick') {
      if (
        !(event instanceof MouseEvent) ||
        event.button !== 1 ||
        target.closest('a')?.href !== signup
      )
        return;
    } else if (event.type === 'click') {
      if (
        !target.closest('main fieldset button:enabled') &&
        target.closest('a')?.href !== signup
      )
        return;
    } else if (!target.closest('main fieldset')) return;
    checked = true;
    const consent = readConsent(document.cookie);
    if (consent?.expires && !consent.tool)
      saveConsent({ entry: consent.entry, expires: consent.expires, tool });
  };
  document.addEventListener('click', onToolAction, true);
  document.addEventListener('auxclick', onToolAction, true);
  document.addEventListener('input', onToolAction);
  document.addEventListener('change', onToolAction);
  return () => {
    document.removeEventListener('click', onLinkClick);
    document.removeEventListener('click', onToolAction, true);
    document.removeEventListener('auxclick', onToolAction, true);
    document.removeEventListener('input', onToolAction);
    document.removeEventListener('change', onToolAction);
  };
};

export const MeasurementPreference = () => {
  const [blocked, setBlocked] = useState(false);
  return (
    <details className="max-w-sm text-sm text-muted-foreground">
      <summary className="cursor-pointer underline underline-offset-4">
        Analytics preferences
      </summary>
      <label className="mt-3 flex items-start gap-2 leading-relaxed">
        <input
          ref={onMount}
          disabled
          type="checkbox"
          className="mt-1"
          onChange={(event) => {
            const enabled = event.currentTarget.checked;
            const path = location.pathname;
            if (!enabled) saveConsent(null);
            else if (isMarketingPath(path))
              saveConsent({
                entry: {
                  source: acquisitionSource(document.referrer, location.search),
                  path,
                },
                expires: Math.floor(Date.now() / 1000) + consentSeconds,
              });
            const saved = Boolean(readEntry(document.cookie));
            setBlocked(saved !== enabled);
            event.currentTarget.checked = saved;
            if (enabled && saved) measure('entry');
          }}
        />
        Allow a seven-day cookie to record how I found Promptly, the first tool
        I use or sign up from, and clicks on sign-up and sales links. If I sign
        up, check whether I or my team publish a prompt in the first week.
      </label>
      {blocked && <p role="status">Your browser blocked this change.</p>}
    </details>
  );
};
