import { RouterContextProvider } from 'react-router';
import {
  dashboardTimingContext,
  startDashboardTiming,
} from '../../app/lib/dashboard-timing.server';
import { expect, test } from '../fixtures/base';

const tag = 'abcdef01'.repeat(4);
const start = (path: string, header?: string, method = 'GET') => {
  const url = new URL(path, 'https://app.promptlycms.com');
  const headers = new Headers({ cookie: 'private-cookie' });
  if (header) headers.set('x-promptly-runtime-check', header);
  return startDashboardTiming(
    new Request(url, { headers, method }),
    url,
    false,
  );
};

test('only a tagged dashboard document records timing', () => {
  for (const header of [
    undefined,
    tag.slice(1),
    `${tag}0`,
    tag.toUpperCase(),
    'z'.repeat(32),
  ]) {
    expect(start('/dashboard', header)).toBeNull();
  }
  expect(start('/dashboard.data', tag)).toBeNull();
  expect(start('/dashboard/', tag)).toBeNull();
  expect(start('/dashboard', tag, 'POST')).toBeNull();
  expect(start('/dashboard', tag, 'HEAD')).toBeNull();
  expect(start('/dashboard', tag)).not.toBeNull();
});

test('interleaved contexts log only their own timing and aggregate database metadata', () => {
  const first = new RouterContextProvider();
  const second = new RouterContextProvider();
  first.set(
    dashboardTimingContext,
    start('/dashboard?secret=private-query', tag),
  );
  second.set(dashboardTimingContext, start('/dashboard', tag));
  const lines: string[] = [];
  const info = console.info;
  try {
    console.info = (line) => lines.push(line);
    first.get(dashboardTimingContext)?.mark('authMs');
    second.get(dashboardTimingContext)?.finish(302);
    first.get(dashboardTimingContext)?.recordBatch([
      {
        meta: {
          duration: 42,
          timings: { sql_duration_ms: 3 },
          total_attempts: 2,
        },
        results: [{ private: 'private-data' }],
      },
      { meta: { duration: 4, total_attempts: 1 } },
    ] as D1Result[]);
    first.get(dashboardTimingContext)?.endBatch(false);
    first.get(dashboardTimingContext)?.finish(200);
  } finally {
    console.info = info;
  }
  expect(lines).toHaveLength(2);
  for (const line of lines) {
    expect(line).not.toContain(tag);
    expect(line).not.toContain('private');
    expect(line).not.toContain('/dashboard');
  }
  expect(JSON.parse(lines[0])).toMatchObject({
    authMs: null,
    sqlMs: null,
    attempts: null,
    fallback: null,
    status: 302,
  });
  expect(JSON.parse(lines[1])).toMatchObject({
    event: 'dashboard-timing',
    authMs: expect.any(Number),
    sqlMs: 7,
    attempts: 2,
    fallback: false,
    status: 200,
  });
});

test('logging failure does not interrupt a response', () => {
  const timing = start('/dashboard', tag);
  const info = console.info;
  try {
    console.info = () => {
      throw new Error('unavailable');
    };
    expect(() => timing?.finish(200)).not.toThrow();
  } finally {
    console.info = info;
  }
});
