import { temporal } from 'zundo';
import { create } from 'zustand';
import { shallow } from 'zustand/vanilla/shallow';
import type { SchemaField } from '~/lib/schema-types';

export type AttachedSnippet = {
  id: string;
  snippetId: string;
  snippetName: string;
  snippetVersionId: string | null;
  snippetVersionLabel: string | null;
  sortOrder: number;
  isDeleted: boolean;
};

export type PromptEditorState = {
  systemMessage: string;
  userMessage: string;
  schemaFields: SchemaField[];
  model: string | null;
  temperature: number;
  inputData: unknown;
  inputDataRootName: string | null;
  testModel: string | null;
  testTemperature: number | null;
  testVersionOverride: string | null;
  lastOutputTokens: number | null;
  lastSystemInputTokens: number | null;
  lastUserInputTokens: number | null;
  attachedSnippets: AttachedSnippet[];
  _promptId: string | null;
  _initialized: boolean;
};

type InitializeData = {
  systemMessage: string;
  userMessage: string;
  schemaFields: SchemaField[];
  model: string | null;
  temperature: number;
  inputData: unknown;
  inputDataRootName: string | null;
  testModel: string | null;
  testTemperature: number | null;
  testVersionOverride: string | null;
  lastOutputTokens: number | null;
  lastSystemInputTokens: number | null;
  lastUserInputTokens: number | null;
  attachedSnippets: AttachedSnippet[];
  promptId: string | null;
};

export type PromptEditorActions = {
  initialize: (data: InitializeData) => void;
  reset: () => void;
  setSystemMessage: (value: string) => void;
  setUserMessage: (value: string) => void;
  setSystemMessageFromRemote: (value: string) => void;
  setUserMessageFromRemote: (value: string) => void;
  setSchemaFields: (fields: SchemaField[]) => void;
  addSchemaField: (field: SchemaField) => void;
  updateSchemaField: (id: string, updates: Partial<SchemaField>) => void;
  deleteSchemaField: (id: string) => void;
  setModel: (model: string | null) => void;
  setTemperature: (temp: number) => void;
  setInputData: (data: unknown, rootName?: string | null) => void;
  setTestModel: (model: string | null) => void;
  setTestTemperature: (temp: number | null) => void;
  setTestVersionOverride: (version: string | null) => void;
  setLastOutputTokens: (tokens: number | null) => void;
  setLastSystemInputTokens: (tokens: number | null) => void;
  setLastUserInputTokens: (tokens: number | null) => void;
  setAttachedSnippets: (snippets: AttachedSnippet[]) => void;
  addSnippet: (snippet: AttachedSnippet) => void;
  removeSnippet: (snippetId: string) => void;
  reorderSnippets: (snippets: AttachedSnippet[]) => void;
  updateSnippetVersion: (
    snippetId: string,
    versionId: string | null,
    versionLabel: string | null,
  ) => void;
};

type PromptEditorStore = PromptEditorState & PromptEditorActions;

const initialState: PromptEditorState = {
  systemMessage: '',
  userMessage: '',
  schemaFields: [],
  model: null,
  temperature: 0.5,
  inputData: null,
  inputDataRootName: null,
  testModel: null,
  testTemperature: null,
  testVersionOverride: null,
  lastOutputTokens: null,
  lastSystemInputTokens: null,
  lastUserInputTokens: null,
  attachedSnippets: [],
  _promptId: null,
  _initialized: false,
};

export const usePromptEditorStore = create<PromptEditorStore>()(
  temporal(
    (set) => ({
      ...initialState,

      initialize: (data) => {
        set({
          systemMessage: data.systemMessage,
          userMessage: data.userMessage,
          schemaFields: data.schemaFields,
          model: data.model,
          temperature: data.temperature,
          inputData: data.inputData,
          inputDataRootName: data.inputDataRootName,
          testModel: data.testModel,
          testTemperature: data.testTemperature,
          testVersionOverride: data.testVersionOverride,
          lastOutputTokens: data.lastOutputTokens,
          lastSystemInputTokens: data.lastSystemInputTokens,
          lastUserInputTokens: data.lastUserInputTokens,
          attachedSnippets: data.attachedSnippets,
          _promptId: data.promptId,
          _initialized: true,
        });
        // Clear history after initialization so the initial state becomes the baseline
        usePromptEditorStore.temporal.getState().clear();
      },

      reset: () => {
        set(initialState);
        usePromptEditorStore.temporal.getState().clear();
      },

      setSystemMessage: (value) => set({ systemMessage: value }),

      setUserMessage: (value) => set({ userMessage: value }),

      setSystemMessageFromRemote: (value) => {
        // Pause Zundo so remote updates don't add to undo history
        usePromptEditorStore.temporal.getState().pause();
        set({ systemMessage: value });
        usePromptEditorStore.temporal.getState().resume();
      },

      setUserMessageFromRemote: (value) => {
        // Pause Zundo so remote updates don't add to undo history
        usePromptEditorStore.temporal.getState().pause();
        set({ userMessage: value });
        usePromptEditorStore.temporal.getState().resume();
      },

      setSchemaFields: (fields) => set({ schemaFields: fields }),

      addSchemaField: (field) =>
        set((state) => ({ schemaFields: [...state.schemaFields, field] })),

      updateSchemaField: (id, updates) =>
        set((state) => ({
          schemaFields: state.schemaFields.map((field) =>
            field.id === id ? { ...field, ...updates } : field,
          ),
        })),

      deleteSchemaField: (id) =>
        set((state) => ({
          schemaFields: state.schemaFields.filter((field) => field.id !== id),
        })),

      setModel: (model) => set({ model }),

      setTemperature: (temp) => set({ temperature: temp }),

      setInputData: (data, rootName) =>
        set((state) => ({
          inputData: data,
          inputDataRootName:
            rootName !== undefined ? rootName : state.inputDataRootName,
        })),

      setTestModel: (model) => set({ testModel: model }),

      setTestTemperature: (temp) => set({ testTemperature: temp }),

      setTestVersionOverride: (version) =>
        set({ testVersionOverride: version }),

      setLastOutputTokens: (tokens) => set({ lastOutputTokens: tokens }),

      setLastSystemInputTokens: (tokens) =>
        set({ lastSystemInputTokens: tokens }),

      setLastUserInputTokens: (tokens) => set({ lastUserInputTokens: tokens }),

      setAttachedSnippets: (snippets) => set({ attachedSnippets: snippets }),

      addSnippet: (snippet) =>
        set((state) => ({
          attachedSnippets: [...state.attachedSnippets, snippet],
        })),

      removeSnippet: (snippetId) =>
        set((state) => ({
          attachedSnippets: state.attachedSnippets.filter(
            (s) => s.snippetId !== snippetId,
          ),
        })),

      reorderSnippets: (snippets) => set({ attachedSnippets: snippets }),

      updateSnippetVersion: (snippetId, versionId, versionLabel) =>
        set((state) => ({
          attachedSnippets: state.attachedSnippets.map((s) =>
            s.snippetId === snippetId
              ? {
                  ...s,
                  snippetVersionId: versionId,
                  snippetVersionLabel: versionLabel,
                }
              : s,
          ),
        })),
    }),
    {
      partialize: (state) => ({
        systemMessage: state.systemMessage,
        userMessage: state.userMessage,
        schemaFields: state.schemaFields,
        model: state.model,
        temperature: state.temperature,
        inputData: state.inputData,
        inputDataRootName: state.inputDataRootName,
        testModel: state.testModel,
        testTemperature: state.testTemperature,
        testVersionOverride: state.testVersionOverride,
        lastOutputTokens: state.lastOutputTokens,
        lastSystemInputTokens: state.lastSystemInputTokens,
        lastUserInputTokens: state.lastUserInputTokens,
        attachedSnippets: state.attachedSnippets,
      }),
      limit: 100,
      // Record the first edit in each typing burst immediately. A delayed
      // history write could outlive clear() and undo into another prompt.
      handleSet: (record) => {
        let lastField: string | undefined;
        let lastSnapshot = 0;
        return (previous, _, current) => {
          const field =
            typeof previous !== 'function'
              ? (['systemMessage', 'userMessage'] as const).find(
                  (key) => previous[key] !== current[key],
                )
              : undefined;
          const { pastStates, futureStates } =
            usePromptEditorStore.temporal.getState();
          const now = Date.now();
          if (
            field &&
            field === lastField &&
            pastStates.length &&
            !futureStates.length &&
            now - lastSnapshot < 500
          )
            return;
          lastField = field;
          lastSnapshot = now;
          record(previous);
        };
      },
      equality: (pastState, currentState) => {
        // Typing changes the undo state without needing to compare the input data.
        if (
          pastState.systemMessage !== currentState.systemMessage ||
          pastState.userMessage !== currentState.userMessage
        )
          return false;
        return (
          shallow(pastState, currentState) ||
          JSON.stringify(pastState) === JSON.stringify(currentState)
        );
      },
    },
  ),
);
