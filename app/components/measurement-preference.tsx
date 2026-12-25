import { useState } from 'react';
import { acquisitionSource, cookieName, readEntry } from '~/lib/acquisition';
import { isMarketingPath, marketingOrigin } from '~/lib/marketing';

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
  if (link.href === 'https://app.promptlycms.com/sign-up') measure('signup');
  if (link.href.startsWith('mailto:') && link.href.includes('sales%20enquiry'))
    measure('sales');
};

const onMount = (node: HTMLInputElement | null) => {
  if (!node) return;
  node.checked = Boolean(readEntry(document.cookie));
  node.disabled = false;
  document.addEventListener('click', onLinkClick);
  return () => document.removeEventListener('click', onLinkClick);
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
            if (enabled && !isMarketingPath(location.pathname)) {
              event.currentTarget.checked = false;
              return;
            }
            const scope =
              location.origin === marketingOrigin
                ? '; Domain=promptlycms.com; Secure'
                : '';
            const value = enabled
              ? `${acquisitionSource(document.referrer, location.search)}:${location.pathname}`
              : '';
            // biome-ignore lint/suspicious/noDocumentCookie: Verify consent synchronously before the entry beacon or a navigation.
            document.cookie = `${cookieName}=${value}; Path=/; SameSite=Lax; Max-Age=${enabled ? 604800 : 0}${scope}`;
            const saved = Boolean(readEntry(document.cookie));
            setBlocked(saved !== enabled);
            event.currentTarget.checked = saved;
            if (enabled && saved) measure('entry');
          }}
        />
        Allow a seven-day cookie to measure how I found Promptly, sign-up and
        sales clicks, and whether my new workspace publishes a prompt.
      </label>
      {blocked && <p role="status">Your browser blocked this change.</p>}
    </details>
  );
};
