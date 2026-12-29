import { join } from 'node:path';
import type { Config } from '@react-router/dev/config';
import { buildAppRetry } from './scripts/build-app-retry';

export default {
  ssr: true,
  buildEnd: ({ reactRouterConfig }) =>
    buildAppRetry(join(reactRouterConfig.buildDirectory, 'client')),
} satisfies Config;
