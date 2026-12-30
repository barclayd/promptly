import { expect, test } from '@playwright/test';
import {
  acquisitionSource,
  consentSeconds,
  cookieName,
  readEntry,
  readSignupTool,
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
    value: `organic:${path}:${cookie?.expires}`,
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
  const updated = (await context.cookies()).find(
    ({ name }) => name === cookieName,
  );
  expect(updated?.value).toBe(`campaign:/contact:${updated?.expires}`);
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

test('search and assistant referrals retain only the allowlisted channel', () => {
  for (const [host, channel] of [
    ['www.bing.com', 'bing'],
    ['chatgpt.com', 'chatgpt'],
    ['chat.openai.com', 'chatgpt'],
    ['claude.ai', 'claude'],
    ['www.perplexity.ai', 'perplexity'],
    ['copilot.microsoft.com', 'copilot'],
    ['gemini.google.com', 'gemini'],
  ]) {
    expect(acquisitionSource(`https://${host}/?q=private`, '')).toBe(channel);
    expect(acquisitionSource(`https://${host}.example.org/`, '')).toBe(
      'referral',
    );
    expect(readEntry(`${cookieName}=${channel}:/demo`)).toEqual({
      source: channel,
      path: '/demo',
    });
  }
  expect(acquisitionSource('', '?utm_source=chatgpt.com')).toBe('chatgpt');
  expect(acquisitionSource('https://bing.com', '?msclkid=123')).toBe(
    'campaign',
  );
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

test('only a first tool interaction after consent is attributed, with no input data or extension', async ({
  page,
  context,
}) => {
  const entry = async () =>
    (await context.cookies()).find(({ name }) => name === cookieName);
  const consent = page.getByRole('checkbox', {
    name: /Allow a seven-day cookie/,
  });
  const preferences = page.getByText('Analytics preferences', { exact: true });
  await page.goto('/tools/prompt-diff?q=private');
  const editor = page.getByLabel('Original', { exact: true });
  await editor.fill('private before consent');
  expect(await entry()).toBeUndefined();

  await page.goto('/guides?utm_source=agency');
  await preferences.click();
  await consent.check();
  const original = await entry();
  expect(original?.value).toBe(`agency:/guides:${original?.expires}`);

  await page.goto('/tools/mcp-config-generator?client=private');
  await page.getByLabel('Assistant').focus();
  expect(await entry()).toEqual(original);
  await page.goto('/tools/prompt-diff?q=private');
  await editor.fill('private after consent');
  const firstTool = await entry();
  expect(firstTool).toEqual({
    ...original,
    value: `${original?.value}:/tools/prompt-diff`,
  });

  await page.goto('/tools/mcp-config-generator');
  await page.getByLabel('Assistant').selectOption('Cursor');
  expect(await entry()).toEqual(firstTool);
  await preferences.click();
  await consent.uncheck();
  await page.getByLabel('Assistant').selectOption('ChatGPT');
  expect(await entry()).toBeUndefined();

  await consent.check();
  await page.getByLabel('Assistant').selectOption('Codex');
  expect(readSignupTool(await page.evaluate(() => document.cookie))).toBe(
    '/tools/mcp-config-generator',
  );
});

test('a keyboard action counts, but the old preference does not grant tool consent', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: cookieName, value: 'organic:/', url: baseURL },
  ]);
  await page.goto('/tools/prompt-diff');
  const swap = page.getByRole('button', { name: 'Swap drafts' });
  await expect(swap).toBeEnabled();
  await swap.press('Enter');
  expect(await page.evaluate(() => document.cookie)).toContain(
    `${cookieName}=organic:/`,
  );
  expect(readSignupTool(await page.evaluate(() => document.cookie))).toBeNull();
  await page.getByText('Analytics preferences', { exact: true }).click();
  const consent = page.getByRole('checkbox', {
    name: /Allow a seven-day cookie/,
  });
  await consent.uncheck();
  await consent.check();
  expect(readSignupTool(await page.evaluate(() => document.cookie))).toBeNull();
  await swap.press('Enter');
  expect(readSignupTool(await page.evaluate(() => document.cookie))).toBe(
    '/tools/prompt-diff',
  );
});

test('a direct sign-up link from a tool gets credit without an earlier edit', async ({
  page,
  context,
  baseURL,
}) => {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const value = `organic:/tools:${expires}`;
  await context.addCookies([
    { name: cookieName, value, url: baseURL, expires },
  ]);
  await page.goto('/tools/json-schema-builder');
  await expect(page.getByLabel('Sample JSON')).toBeEnabled();
  const signup = 'https://app.promptlycms.com/sign-up';
  await page.route(signup, (route) =>
    route.fulfill({ status: 200, body: 'Sign up' }),
  );
  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Start free' })
    .click();
  await expect(page).toHaveURL(signup);
  expect(
    (await context.cookies()).find(({ name }) => name === cookieName),
  ).toMatchObject({
    value: `${value}:/tools/json-schema-builder`,
    expires,
  });
});

test('tool attribution rejects duplicate, expired, overlong, malformed and non-tool cookies', () => {
  const now = Math.floor(Date.now() / 1000);
  const expires = now + 3600;
  const entry = `${cookieName}=organic:/guides:${expires}`;
  const attributed = `${entry}:/tools/prompt-diff`;
  expect(readEntry(attributed)).toEqual({ source: 'organic', path: '/guides' });
  expect(readSignupTool(entry)).toBeNull();
  expect(readSignupTool(attributed)).toBe('/tools/prompt-diff');
  for (const cookies of [
    `${entry}:`,
    `${entry}:/tools`,
    `${entry}:/tools/anything`,
    `${entry}:/guides`,
    `${entry}:/tools/prompt-diff?text=private`,
    `${attributed}:`,
    `${attributed}:more`,
    `${attributed}; ${entry}`,
    `${cookieName}=organic:/:${now}:/tools/prompt-diff`,
    `${cookieName}=organic:/:${now + consentSeconds + 60}:/tools/prompt-diff`,
    `${cookieName}=direct:/:${expires}.0:/tools/prompt-diff`,
    `${cookieName}=direct:/:/tools/prompt-diff`,
  ]) {
    expect(readSignupTool(cookies), cookies).toBeNull();
    expect(readEntry(cookies), cookies).toBeNull();
  }
});
