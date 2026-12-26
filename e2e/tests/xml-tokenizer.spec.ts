import { execFileSync } from 'node:child_process';
import { type Token, tokenize } from '../../app/lib/xml-tokenizer';
import { expect, test } from '../fixtures/base';

test('unfinished variables stay literal and preserve surrounding XML', () => {
  // A stalled synchronous tokenizer would also block Playwright's timeout.
  const incomplete = '${'.repeat(25_000);
  const source = `\${customer}<system name="${incomplete}">Hello ${incomplete}</system>\${`;
  const result = execFileSync(
    'bun',
    [
      '-e',
      `import { tokenize } from './app/lib/xml-tokenizer';
       console.log(JSON.stringify(tokenize(await Bun.stdin.text())));`,
    ],
    { input: source, encoding: 'utf8', timeout: 5000 },
  );
  const tokens: Token[] = JSON.parse(result);
  expect(tokens.map((token) => token.value).join('')).toBe(source);
  expect(tokens).toContainEqual({ type: 'attr-value', value: incomplete });
  expect(tokens[0]).toEqual({ type: 'variable', value: `\${customer}` });
  expect(tokens.slice(-3)).toEqual([
    { type: 'text', value: `Hello ${incomplete}` },
    { type: 'tag', value: '</system>' },
    { type: 'text', value: '${' },
  ]);
});

test('complete variables keep their highlighting in tags, attributes and text', () => {
  const source = `<note \${props} name="Hi \${name}!">\${body}</note>`;
  const tokens = tokenize(source);
  expect(tokens.map((token) => token.value).join('')).toBe(source);
  expect(tokens.filter((token) => token.type === 'variable')).toEqual([
    { type: 'variable', value: `\${props}` },
    { type: 'variable', value: `\${name}` },
    { type: 'variable', value: `\${body}` },
  ]);
});
