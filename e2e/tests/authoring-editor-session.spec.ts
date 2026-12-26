import type { BrowserAuthoringDocument } from '../../app/lib/authoring/browser-types';
import {
  attachBrowserEditorSession,
  getBrowserEditorSession,
} from '../../app/lib/authoring/editor-session';
import { promptDefinitionSchema } from '../../app/lib/validations/authoring';
import { usePromptEditorStore } from '../../app/stores/prompt-editor-store';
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

test('only accepted remote revisions invalidate whole-prompt undo and redo', async () => {
  const store = usePromptEditorStore;
  const originalFetch = globalThis.fetch;
  const initial = prompt('shared');
  const saved = {
    ...initial,
    revision: 'r2',
    definition: { ...initial.definition, systemMessage: 'Local edit' },
  };
  const remote = {
    ...saved,
    revision: 'r3',
    definition: { ...saved.definition, userMessage: 'Collaborator edit' },
  };
  globalThis.fetch = async () =>
    Response.json({ status: 'saved', document: saved });
  store
    .getState()
    .initialize({ ...store.getInitialState(), promptId: initial.id });
  const session = getBrowserEditorSession(initial);
  const detach = attachBrowserEditorSession(session);
  try {
    store.getState().setSystemMessage('Local edit');
    expect((await session.flush()).status).toBe('saved');
    session.receiveRemote(saved);
    session.receiveRemote(initial);
    expect(store.temporal.getState().pastStates).toHaveLength(1);

    session.receiveRemote(remote);
    store.temporal.getState().undo();
    expect(store.getState()).toMatchObject({
      systemMessage: 'Local edit',
      userMessage: 'Collaborator edit',
    });
    expect(session.getSnapshot().dirty).toBe(false);

    store.getState().setSystemMessage('Keep this');
    store.getState().setUserMessage('Undo this');
    store.temporal.getState().undo();
    session.receiveRemote({ ...remote, revision: 'r4' });
    expect(store.temporal.getState().futureStates).toHaveLength(1);
    expect(session.reapplyLocal()).toBe(true);
    store.temporal.getState().redo();
    expect(store.getState().userMessage).toBe('Collaborator edit');
    expect(store.getState().systemMessage).toBe('Keep this');

    store.getState().setSystemMessage('Discard this');
    session.receiveRemote({ ...remote, revision: 'r5' });
    expect(session.acceptRemote()).toBe(true);
    store.temporal.getState().undo();
    expect(store.getState().systemMessage).toBe('Local edit');
    expect(session.getSnapshot().dirty).toBe(false);
  } finally {
    detach();
    store.getState().reset();
    globalThis.fetch = originalFetch;
  }
});
