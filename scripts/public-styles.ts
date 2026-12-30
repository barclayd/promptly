import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';

type PublicFont = { file: string; range: string; fallback: string };

export const interFaces = (font: PublicFont, display: 'optional' | 'swap') => {
  const face = (file: string, range: string) =>
    `@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:${display};src:url("${file}") format("woff2");unicode-range:${range}}`;
  return (
    face('/fonts/inter-latin.woff2', font.fallback) +
    face(font.file, font.range)
  );
};

// Scan the UI sources as well as the exported HTML so closed menus, inactive
// tabs and later frames of the demos keep their styles after hydration.
const publicSources = [
  'root.tsx',
  'routes/{landing,demo,guides,marketing}.tsx',
  'components/landing/**/*.tsx',
  'components/guides/**/*.tsx',
  'components/workbench/**/*.tsx',
  'routes/resources.tsx',
  'components/ui/{textarea,input,label}.tsx',
  'components/measurement-preference.tsx',
  'components/ui/{button,badge,shine-text,tabs}.tsx',
  'lib/{landing-data,utils}.ts',
];

export const buildPublicStyles = async (
  html: string[],
  font: PublicFont,
): Promise<string> => {
  const base = resolve(import.meta.dirname, '../app');
  const scanner = new Scanner({
    sources: publicSources.map((pattern) => ({
      base,
      pattern,
      negated: false,
    })),
  });
  const documents = html.map((page) => ({
    content: page.replace(/<(script|style)\b[^>]*>.*?<\/\1>/gs, ''),
    extension: 'html',
  }));
  const candidates = new Set([
    ...scanner.scan(),
    ...scanner.scanFiles(documents),
  ]);

  const css = await readFile(resolve(base, 'app.css'), 'utf8');
  const inter = /@font-face\s*\{\s*font-family:\s*"Inter";[^}]*\}/;
  assert.match(css, inter, 'Missing Inter declaration in app.css');
  const source = css
    .replace('@import "tailwindcss";', '@import "tailwindcss" source(none);')
    .replace(/@source [^;]+;/g, '')
    .replace(inter, interFaces(font, 'swap'));
  const compiler = await compile(source, { base, onDependency: () => {} });
  assert.equal(compiler.root, 'none', 'Public CSS must use explicit sources');
  return optimize(compiler.build([...candidates]), { minify: true }).code;
};
