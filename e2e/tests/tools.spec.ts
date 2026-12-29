import { expect, test } from '@playwright/test';
import {
  changes,
  schemaFor,
  typeScriptFor,
  validate,
} from '../../app/components/workbench/transforms';
import { acquisitionSource, readEntry } from '../../app/lib/acquisition';
import { roundIndex, rounds, weekIndex } from '../../app/lib/reply-challenge';
import { challengeFeed } from '../../app/lib/reply-votes.server';

test('variable handling supports false and zero without expanding arbitrary data', () => {
  expect(
    validate(`\${a} {{b}} {{toString}}`, '{"a":false,"b":0}'),
  ).toMatchObject({ missing: ['toString'], result: 'false 0 {{toString}}' });
  expect(
    validate(`\${a}`.repeat(100), `{"a":"${'x'.repeat(3000)}"}`).problem,
  ).toContain('too long');
  expect(
    typeScriptFor(`Hello " {{first-name}} \${first-name}`).text.match(
      /"first-name": string/g,
    ),
  ).toHaveLength(1);
  expect(schemaFor(`${'['.repeat(22)}1${']'.repeat(22)}`).error).toContain(
    'nesting',
  );
  expect(changes('word '.repeat(2200), 'some '.repeat(2200))).toBeNull();
});

test('channel attribution is limited to known sources and public paths', () => {
  expect(acquisitionSource('https://github.com/user/repo', '')).toBe('github');
  expect(acquisitionSource('https://github.com.example.org', '')).toBe(
    'referral',
  );
  expect(acquisitionSource('', '?utm_source=agency')).toBe('agency');
  expect(readEntry('promptly_entry=agency:/research')).toEqual({
    source: 'agency',
    path: '/research',
  });
  expect(readEntry('promptly_entry=agency:/research?anything')).toBeNull();
  expect(readEntry('promptly_entry=agency:/review/private')).toBeNull();
  expect(readEntry('promptly_entry=somebody:/tools')).toBeNull();
});

test('custom rates and volume control the estimate and export', async ({
  page,
}) => {
  for (const path of ['prompt-cost-calculator', 'model-cost-comparison']) {
    await page.goto(`/tools/${path}`, { waitUntil: 'networkidle' });
    await page.getByRole('combobox').first().selectOption('custom');
    await page.getByLabel('Input tokens', { exact: true }).fill('1000');
    await page.getByLabel('Output tokens', { exact: true }).fill('0');
    const calls = page.getByLabel('Requests per month', { exact: true });
    await calls.fill('1000');
    if (path === 'prompt-cost-calculator')
      await expect(page.locator('output').first()).toHaveText('$1.00');
    const csv = page.getByRole('button', { name: 'CSV', exact: true });
    const download = page.waitForEvent('download');
    await csv.click();
    expect((await download).suggestedFilename()).toBe('model-costs.csv');
    await calls.fill('-1');
    await expect(csv).toBeDisabled();
    await expect(page.getByText(/Use whole quantities/)).toBeVisible();
  }
});

test('diff and version history compare and restore local drafts', async ({
  page,
}) => {
  await page.goto('/tools/prompt-diff', { waitUntil: 'networkidle' });
  await page.getByLabel('Original', { exact: true }).fill('Say hello');
  await page.getByLabel('Revision', { exact: true }).fill('Say goodbye');
  await expect(page.locator('ins')).toContainText('goodbye');
  await page.getByText('Swap drafts').click();
  await expect(page.locator('del')).toContainText('goodbye');
  await page.goto('/tools/prompt-version-history', {
    waitUntil: 'networkidle',
  });
  const draft = page.getByRole('textbox', { name: 'Current draft' });
  await draft.fill('First');
  await page.getByText('Save version', { exact: true }).click();
  await draft.fill('Second');
  await page.getByText('Use v1', { exact: true }).click();
  await expect(draft).toHaveValue('First');
  await page.getByText('Clear history', { exact: true }).click();
  await page.getByText('Confirm clear').click();
  await expect(draft).toHaveValue('First');
});

test('validate, convert and generate schemas without uploading prompt text', async ({
  page,
}) => {
  const uploaded: string[] = [];
  page.on('request', (r) => {
    if ([r.url(), r.postData()].join(' ').includes('private_marker'))
      uploaded.push(r.url());
  });
  await page.goto('/tools/prompt-variable-validator', {
    waitUntil: 'networkidle',
  });
  await page.getByLabel('Prompt template').fill('Hello {{private_marker}}');
  await page.getByLabel('Input data').fill('{}');
  await expect(page.getByText('Missing private_marker')).toBeVisible();
  await page.getByLabel('Input data').fill('{"private_marker":"team"}');
  await expect(page.getByText('Hello team')).toBeVisible();
  await page.goto('/tools/prompt-to-typescript', { waitUntil: 'networkidle' });
  await page.getByLabel('Prompt template').fill(`Use \${private_marker}`);
  await expect(page.locator('main pre')).toContainText(
    'input["private_marker"]',
  );
  await page.goto('/tools/json-schema-builder', { waitUntil: 'networkidle' });
  await page.getByLabel('Sample JSON').fill('invalid');
  await expect(page.getByText(/Check your JSON sample/)).toBeVisible();
  await page.getByLabel('Sample JSON').fill('{"private_marker":42}');
  await expect(page.locator('main pre')).toContainText('"type": "integer"');
  expect(uploaded).toEqual([]);
});

test('MCP config starts read-only and keeps paid calls opt-in', async ({
  page,
}) => {
  await page.goto('/tools/mcp-config-generator', { waitUntil: 'networkidle' });
  await page.getByLabel('Assistant').selectOption('Cursor');
  await page.getByLabel('Public client ID').fill('public-id');
  const code = page.locator('main pre');
  await expect(code).toContainText('public-id');
  await expect(code).not.toContainText('mcp:write');
  await page.getByLabel('Access', { exact: false }).first().selectOption('3');
  await expect(code).toContainText('mcp:publish');
  await expect(code).not.toContainText('mcp:run');
  await page.getByText('Allow paid model tests').click();
  await expect(code).toContainText('mcp:run');
});

test('Monday rotation, deep links and anonymous opt-in votes', async ({
  page,
  request,
}) => {
  const monday = Date.UTC(2027, 0, 4);
  expect(roundIndex(weekIndex(monday - 1))).toBe(0);
  expect(await challengeFeed(monday).text()).toContain('#case-2');
  expect((await request.get('/api/challenge/feed.xml')).status()).toBe(200);
  expect((await request.post('/api/challenge/1/A')).status()).toBe(403);
  const votes: string[] = [];
  await page.route(
    'https://app.promptlycms.com/api/challenge/**',
    async (route) => {
      votes.push(route.request().url());
      await route.fulfill({
        status: 204,
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    },
  );
  await page.goto('/challenge#case-1', { waitUntil: 'networkidle' });
  for (const [i, [topic]] of rounds.entries()) {
    await expect(
      page.getByText(`Case ${String(i + 1).padStart(2, '0')} / ${topic}`, {
        exact: true,
      }),
    ).toBeVisible();
    await page.getByText('Neither reply is ready').click();
    await expect(page.getByText(/You chose neither/)).toBeVisible();
    expect(votes).toHaveLength(0);
    if (i < rounds.length - 1) await page.getByText('Next case').click();
  }
  await page.getByText('Submit anonymous vote').click();
  await expect(page.getByText('Vote counted')).toBeVisible();
  expect(votes).toEqual(['https://app.promptlycms.com/api/challenge/11/C']);
});
