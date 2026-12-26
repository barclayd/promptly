import { useSyncExternalStore } from 'react';
import { usePromptEditorStore } from '~/stores/prompt-editor-store';

// Bind once to the mounted editor, including mobile where there is no
// menubar. Leave native undo alone on other routes and unmanaged inputs.
export const bindPromptUndo = (editor: HTMLElement) => {
  const controller = new AbortController();
  const options = { signal: controller.signal, capture: true };
  editor.addEventListener(
    'beforeinput',
    (event) => {
      if (
        !(event.target instanceof HTMLElement) ||
        !event.target.hasAttribute('data-managed-undo')
      )
        return;
      if (
        event.inputType !== 'historyUndo' &&
        event.inputType !== 'historyRedo'
      )
        return;
      event.preventDefault();
      const history = usePromptEditorStore.temporal.getState();
      if (event.inputType === 'historyRedo') history.redo();
      else history.undo();
    },
    options,
  );
  editor.addEventListener(
    'keydown',
    (event) => {
      if (
        event.isComposing ||
        event.altKey ||
        !(event.metaKey || event.ctrlKey)
      )
        return;
      const key = event.key.toLowerCase();
      const redo =
        (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey);
      if (!redo && key !== 'z') return;
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        target.isContentEditable ||
        (target.matches('input, textarea') &&
          !target.hasAttribute('data-managed-undo'))
      )
        return;
      event.preventDefault();
      const history = usePromptEditorStore.temporal.getState();
      if (redo) history.redo();
      else history.undo();
    },
    options,
  );
  return () => controller.abort();
};

// Subscribe to temporal state for canUndo/canRedo
const subscribeToTemporal = (callback: () => void) => {
  return usePromptEditorStore.temporal.subscribe(callback);
};

const getCanUndo = () => {
  const state = usePromptEditorStore.temporal.getState();
  return state.pastStates.length > 0;
};

const getCanRedo = () => {
  const state = usePromptEditorStore.temporal.getState();
  return state.futureStates.length > 0;
};

export const useUndoRedo = () => {
  const canUndo = useSyncExternalStore(
    subscribeToTemporal,
    getCanUndo,
    () => false,
  );
  const canRedo = useSyncExternalStore(
    subscribeToTemporal,
    getCanRedo,
    () => false,
  );

  const undo = () => {
    usePromptEditorStore.temporal.getState().undo();
  };

  const redo = () => {
    usePromptEditorStore.temporal.getState().redo();
  };

  return { canUndo, canRedo, undo, redo };
};
