import path from 'node:path';
import { cloudflare } from '@cloudflare/vite-plugin';
import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Rolldown includes static dependencies in the first matching group.
// Keep shared primitives ahead of the forms and authenticated sidebar.
const startupGroups = [
  {
    name: 'framework',
    test: /\/node_modules\/(react|react-dom|react-router|remix-themes|@radix-ui\/react-primitive)\/|\/app\/components\/ui\/button\.tsx$/,
  },
  {
    name: 'tabler',
    test: /\/node_modules\/@tabler\/icons-react\//,
    minShareCount: 2,
  },
  { name: 'tabs', test: /\/app\/components\/ui\/(tabs|badge)\.tsx$/ },
  {
    name: 'forms',
    test: /\/app\/components\/ui\/(input|label|separator|sonner|field|card)\.tsx$/,
  },
  { name: 'lucide', test: /\/node_modules\/lucide-react\//, minShareCount: 2 },
  {
    name: 'sidebar',
    test: /\/app\/components\/(sidebar-left|site-header)\.tsx$/,
  },
];

export default defineConfig(() => ({
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    reactRouter(),
  ],
  resolve: {
    alias: {
      'next/navigation': path.resolve(
        import.meta.dirname,
        'app/lib/mocks/next-navigation.ts',
      ),
      '@better-auth/telemetry': path.resolve(
        import.meta.dirname,
        'node_modules/@better-auth/telemetry/dist/index.mjs',
      ),
    },
    tsconfigPaths: true,
  },
  environments: {
    ssr: { build: { minify: true } },
    client: {
      optimizeDeps: { entries: ['app/components/**/*.tsx'] },
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: startupGroups,
            },
          },
        },
      },
    },
  },
  ssr: {
    noExternal: ['nextstepjs'],
  },
  build: {
    // Increase chunk size limit (prompt-detail includes heavy deps like syntax highlighter)
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      onwarn(warning, warn) {
        // Suppress sourcemap warnings from third-party libraries that don't ship complete sourcemaps
        // This is a known Vite 5 / Rollup 4 issue: https://github.com/vitejs/vite/issues/15012
        if (warning.code === 'SOURCEMAP_BROKEN') {
          return;
        }
        // Suppress empty chunk warnings (expected for action-only API routes)
        if (warning.code === 'EMPTY_BUNDLE') {
          return;
        }
        warn(warning);
      },
    },
  },
}));
