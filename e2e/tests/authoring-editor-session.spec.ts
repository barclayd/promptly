import type { BrowserAuthoringDocument } from '../../app/lib/authoring/browser-types';
import {
  attachBrowserEditorSession,
  getBrowserEditorSession,
} from '../../app/lib/authoring/editor-session';
import { promptDefinitionSchema } from '../../app/lib/validations/authoring';
import { expect, test } from '../fixtures/base';

const prompt = (id: string): BrowserAuthoringDocument => ({
  id,
  kind: 'prompt',
  userId: 'alice',
  organizationId: 'workspace',
  revision: 'r1',
  definition: { ...promptDefinitionSchema.parse({ name: id }), folderId: null },
  diagnostics: [],
  version: {
    id: 'draft',
    status: 'draft',
    version: null,
    createdAt: 1,
    updatedAt: null,
    publishedAt: null,
  },
});

const visitOthers = async () => {
  for (let i = 0; i < 100; i++) {
    const session = getBrowserEditorSession(prompt(`other-${i}`));
    const detach = attachBrowserEditorSession(session);
    detach();
  }
};

test('editor sessions release old documents but retain mounted and unconfirmed edits', async () => {
  const originalFetch = globalThis.fetch;
  const slow = Promise.withResolvers<Response>();
  const keys: FormDataEntryValue[] = [];
  const document = prompt('original');
  const saved = {
    ...document,
    revision: 'r2',
    definition: { ...document.definition, systemMessage: 'keep me' },
  };
  Object.assign(globalThis, { window: new EventTarget() });
  globalThis.fetch = async (_, init) => {
    if (!(init?.body instanceof FormData))
      throw new Error('Expected form data');
    const key = init.body.get('requestKey');
    if (!key) throw new Error('Expected a request key');
    keys.push(key);
    if (keys.length === 1) return slow.promise;
    return Response.json({ status: 'saved', document: saved });
  };
  try {
    const old = prompt('old');
    const idle = getBrowserEditorSession(old);
    const session = getBrowserEditorSession(document);
    const detach = attachBrowserEditorSession(session);
    const unsubscribe = idle.subscribe(() => {});
    await visitOthers();
    expect(getBrowserEditorSession(document)).toBe(session);
    expect(getBrowserEditorSession(old)).toBe(idle);
    unsubscribe();

    session.stage({ systemMessage: 'keep me' });
    const saving = session.flush();
    detach();
    await visitOthers();
    expect(getBrowserEditorSession(old)).not.toBe(idle);
    expect(getBrowserEditorSession(document)).toBe(session);
    slow.reject(new Error('offline'));
    expect(await saving).toEqual({ status: 'blocked', reason: 'network' });

    await visitOthers();
    const returned = getBrowserEditorSession(document);
    expect(returned.getSnapshot().definition).toMatchObject({
      systemMessage: 'keep me',
    });
    expect(getBrowserEditorSession({ ...document, userId: 'bob' })).not.toBe(
      returned,
    );
    expect(
      getBrowserEditorSession({ ...document, organizationId: 'other' }),
    ).not.toBe(returned);
    expect((await returned.retry()).status).toBe('saved');
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    await visitOthers();
    expect(getBrowserEditorSession(saved)).not.toBe(returned);
  } finally {
    globalThis.fetch = originalFetch;
    Reflect.deleteProperty(globalThis, 'window');
  }
});
