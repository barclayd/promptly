import { useComposerEditorStore } from '../../app/stores/composer-editor-store';
import { usePromptEditorStore } from '../../app/stores/prompt-editor-store';
import { expect, test } from '../fixtures/base';

test('typing preserves undo and redo without reading unchanged test data', () => {
  const store = usePromptEditorStore;
  const history = store.temporal.getState();
  let reads = 0;
  const input = {
    get name() {
      reads++;
      return 'Alice';
    },
  };
  history.pause();
  store.getState().setInputData(input);
  history.resume();

  store.getState().setUserMessage('Hello');
  expect(reads).toBe(0);
  history.undo();
  expect(store.getState().userMessage).toBe('');
  history.redo();
  expect(store.getState().userMessage).toBe('Hello');
  expect(store.getState().inputData).toBe(input);
});

test('composer history skips text edits and equivalent data but records changed data', () => {
  const store = useComposerEditorStore;
  const history = store.temporal.getState();
  history.pause();
  store.getState().setInputData({ name: 'Alice' });
  history.resume();

  store.getState().setContent('Welcome');
  store.getState().setInputData({ name: 'Alice' });
  expect(store.temporal.getState().pastStates).toHaveLength(0);
  store.getState().setInputData({ name: 'Bob' });
  history.undo();
  expect(store.getState().inputData).toEqual({ name: 'Alice' });
  expect(store.getState().content).toBe('Welcome');
});
