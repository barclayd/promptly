import { writeComposerOutput } from '../../app/lib/composer-output.server';
import { expect, test } from '../fixtures/base';

test('composer output groups words and preserves Unicode across chunks', async () => {
  const output = `${'one two '.repeat(1023)}1234567🙂\n東京`;
  const chunks: string[] = [];
  await writeComposerOutput(output, async (chunk) => {
    chunks.push(chunk);
  });
  expect(chunks).toHaveLength(2);
  expect(chunks.every((chunk) => chunk.isWellFormed())).toBe(true);
  expect(chunks.join('')).toBe(output);
});

test('composer output waits for each write and stops on disconnect', async () => {
  const gate = Promise.withResolvers<void>();
  let writes = 0;
  const stream = writeComposerOutput('x'.repeat(100_000), () => {
    writes++;
    return gate.promise;
  });
  expect(writes).toBe(1);
  gate.reject(new Error('disconnected'));
  await expect(stream).rejects.toThrow('disconnected');
  expect(writes).toBe(1);
});
