import { readFile } from 'node:fs/promises';
import { expect, test } from '../fixtures/base';

test('Gemini pricing changes with the selected schedule and preserves the April study', async ({
  page,
}) => {
  await page.goto('/tools/prompt-cost-calculator', {
    waitUntil: 'networkidle',
  });
  await page
    .getByRole('combobox', { name: 'Model' })
    .selectOption('gemini-3.8-flash');
  await page.getByLabel('Requests per month', { exact: true }).fill('1000000');
  const schedule = page.getByRole('combobox', { name: 'Preset rates' });
  await schedule.selectOption('dec');
  await expect(page.locator('output').first()).toHaveText('$2,025.00');
  await schedule.selectOption('jan');
  await expect(page.locator('output').first()).toHaveText('$4,050.00');

  await page.goto('/research#rates', { waitUntil: 'networkidle' });
  const row = page.locator('#rates tr').filter({ hasText: 'Gemini 2.5 Pro' });
  await expect(row).toContainText('$4,500.00');
  await expect(row).toContainText('$2,025.00');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download rates' }).click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv.split('\n')).toHaveLength(19);
  expect(csv).toContain(
    'April 2026,Gemini 2.5 Pro,1.25,10,1000000,1200,300,4500',
  );
  expect(csv).toContain(
    'January 2027 projection,Gemini 3.8 Flash,1.5,7.5,1000000,1200,300,4050',
  );
});
