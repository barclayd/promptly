import { expect, test } from '@playwright/test';
import {
  acquisitionSource,
  cookieName,
  readEntry,
} from '../../app/lib/acquisition';

test('analytics needs consent, keeps the original entry across pages and can be turned off', async ({
  page,
  context,
}) => {
  const entry = async () =>
    (await context.cookies()).find((cookie) => cookie.name === cookieName);
  const preferences = page.getByText('Analytics preferences', { exact: true });
  const consent = page.getByRole('checkbox', {
    name: /Allow a seven-day cookie/,
  });
  const path = '/guides/move-prompts-out-of-code';

  await page.goto(`${path}?q=private#example`, {
    referer: 'https://www.google.com/search?q=prompt+cms',
  });
  await preferences.click();
  await expect(consent).toBeEnabled();
  await expect(consent).not.toBeChecked();
  expect(await entry()).toBeUndefined();

  await consent.click();
  await expect(consent).toBeChecked();
  const cookie = await entry();
  expect(cookie).toMatchObject({
    value: `organic:${path}`,
    path: '/',
    sameSite: 'Lax',
  });
  const lifetime = (cookie?.expires ?? 0) - Date.now() / 1000;
  expect(lifetime).toBeGreaterThan(604740);
  expect(lifetime).toBeLessThanOrEqual(604800);

  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Privacy' })
    .click();
  await expect(page).toHaveURL(/\/privacy$/);
  await preferences.click();
  await expect(consent).toBeChecked();
  expect(await entry()).toEqual(cookie);

  await consent.click();
  await expect(consent).not.toBeChecked();
  expect(await entry()).toBeUndefined();
  await page.goto('/');
  await preferences.click();
  await expect(consent).toBeEnabled();
  await expect(consent).not.toBeChecked();
  expect(await entry()).toBeUndefined();
});

test('a malformed cookie grants no consent and can be replaced by opting in', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: cookieName, value: 'direct:/private', url: baseURL },
  ]);
  await page.goto('/contact?utm_medium=email&utm_source=private');
  await page.getByText('Analytics preferences', { exact: true }).click();
  const consent = page.getByRole('checkbox', {
    name: /Allow a seven-day cookie/,
  });
  await expect(consent).toBeEnabled();
  await expect(consent).not.toBeChecked();
  await consent.click();
  await expect(consent).toBeChecked();
  expect(
    (await context.cookies()).find(({ name }) => name === cookieName)?.value,
  ).toBe('campaign:/contact');
});

test('only recognised search hosts count as organic and campaign tags take precedence', () => {
  const google = 'https://www.google.co.uk/';
  expect(acquisitionSource(google, '')).toBe('organic');
  expect(acquisitionSource('https://google.com.example.org/', '')).toBe(
    'referral',
  );
  expect(acquisitionSource('', '')).toBe('direct');
  expect(acquisitionSource('invalid referrer', '')).toBe('direct');
  for (const tag of ['utm_medium', 'gclid', 'msclkid']) {
    expect(acquisitionSource(google, `?${tag}=example`)).toBe('campaign');
  }
});

test('entry cookies accept only one known channel and a public page path', () => {
  expect(readEntry(`other=1; ${cookieName}=direct:/; theme=dark`)).toEqual({
    source: 'direct',
    path: '/',
  });
  for (const value of [
    '',
    'referral',
    'unknown:/',
    'campaign:/private',
    'organic:/privacy?email=private',
    'direct:/contact#fragment',
    'referral:/security:extra',
    'direct:https://example.org/',
    'organic:/; promptly_entry=direct:/',
  ]) {
    expect(readEntry(`${cookieName}=${value}`), value).toBeNull();
  }
  expect(readEntry(`other_${cookieName}=direct:/`)).toBeNull();
});
