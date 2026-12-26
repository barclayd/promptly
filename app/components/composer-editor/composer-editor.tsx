'use client';

import { IconCopy, IconCornerDownLeft } from '@tabler/icons-react';
import type { Editor } from '@tiptap/react';
import { Check, CheckCircle2, Loader2, Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
} from '~/components/ui/input-group';
import { copyText } from '~/lib/clipboard';
import { cn } from '~/lib/utils';
import { useComposerEditorStore } from '~/stores/composer-editor-store';
import {
  ComposerToolbar,
  EditorContent,
  getComposerExtensions,
  useEditor,
} from './runtime.client';
import './composer-editor.css';

// Keep Tiptap out of the Worker. With immediatelyRender disabled, the
// first client render also has no toolbar and an empty editor container.
const useComposerEditor = import.meta.env.SSR ? () => null : useEditor;

const formatRelativeTime = (timestamp: number): string => {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);

  if (seconds < 60) return 'just now';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 2) return '1 minute ago';
  if (minutes < 60) return `${minutes} minutes ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 2) return '1 hour ago';
  if (hours < 24) return `${hours} hours ago`;

  const days = Math.floor(hours / 24);
  if (days < 2) return '1 day ago';
  if (days < 30) return `${days} days ago`;

  const months = Math.floor(days / 30);
  if (months < 2) return '1 month ago';
  return `${months} months ago`;
};

const useRelativeTimeDisplay = (timestamp: number | null) => {
  const [display, setDisplay] = useState<string | null>(null);

  useEffect(() => {
    if (!timestamp) {
      setDisplay(null);
      return;
    }

    const update = () => setDisplay(formatRelativeTime(timestamp));
    update();

    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [timestamp]);

  return display;
};

const SaveStatus = ({
  isDirty,
  isPendingSave,
  isSaving,
  lastSavedAt,
}: {
  isDirty?: boolean;
  isPendingSave?: boolean;
  isSaving?: boolean;
  lastSavedAt?: number | null;
}) => {
  const relativeTime = useRelativeTimeDisplay(lastSavedAt ?? null);

  if (isPendingSave || isSaving) {
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Loader2 className="size-3 animate-spin" />
        <span className="text-xs">Saving...</span>
      </span>
    );
  }

  if (relativeTime) {
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground animate-in fade-in duration-300">
        <CheckCircle2 className="size-3 text-emerald-500" />
        <span className="text-xs">
          Saved <span className="text-muted-foreground/70">{relativeTime}</span>
        </span>
      </span>
    );
  }

  if (!isDirty) {
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground/70">
        <CheckCircle2 className="size-3 text-emerald-500/70" />
        <span className="text-xs">Saved</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground/60">
      <span className="size-1.5 rounded-full bg-muted-foreground/40" />
      <span className="text-xs italic">Unsaved changes</span>
    </span>
  );
};

type ComposerEditorProps = {
  content: string;
  onChange?: (html: string) => void;
  isDirty?: boolean;
  isPendingSave?: boolean;
  isSaving?: boolean;
  lastSavedAt?: number | null;
  onTest?: () => void;
  disabled?: boolean;
  prompts?: Array<{ id: string; name: string }>;
  onEditorReady?: (editor: Editor) => void;
  onPromptAdded?: (promptId: string, promptName: string) => void;
  onPromptRefRemoved?: (payload: {
    promptId: string;
    promptName: string;
    promptVersionId: string | null;
  }) => void;
};

export const ComposerEditor = ({
  content,
  onChange,
  isDirty,
  isPendingSave,
  isSaving,
  lastSavedAt,
  onTest,
  disabled,
  prompts,
  onEditorReady,
  onPromptAdded,
  onPromptRefRemoved,
}: ComposerEditorProps) => {
  const isCurrentlySaving = isPendingSave || isSaving;
  const [copied, setCopied] = useState(false);

  const editor = useComposerEditor({
    extensions: import.meta.env.SSR
      ? []
      : getComposerExtensions({ onPromptRefRemoved }),
    content,
    editable: !disabled,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange?.(ed.getHTML());
    },
    editorProps: {
      handleKeyDown: (_view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault();
          onTest?.();
          return true;
        }
        return false;
      },
    },
  });

  // Notify parent when editor is ready
  useEffect(() => {
    if (editor && onEditorReady) {
      onEditorReady(editor);
    }
  }, [editor, onEditorReady]);

  // Sync editable state
  useEffect(() => {
    if (editor) {
      editor.setEditable(!disabled);
    }
  }, [editor, disabled]);

  // Mirror prompts prop into the composer editor store so node views
  // (e.g. the HTML block's prompt picker) can read them without prop-drilling.
  const setStorePrompts = useComposerEditorStore((s) => s.setPrompts);
  useEffect(() => {
    setStorePrompts(prompts);
  }, [prompts, setStorePrompts]);

  const handleCopy = useCallback(async () => {
    if (!editor) return;
    const text = editor.getText();
    if (!text) return;
    const success = await copyText(text);
    setCopied(success);
    if (!success) return;
    setTimeout(() => setCopied(false), 5000);
  }, [editor]);

  const bindSavedContent = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !editor) return;
      const sync = () => {
        const next = useComposerEditorStore.getState().content;
        if (editor.getHTML() !== next) {
          editor
            .chain()
            .setContent(next, { emitUpdate: false })
            .setMeta('addToHistory', false)
            .run();
        }
      };
      sync();
      return useComposerEditorStore.subscribe((state, previous) => {
        if (state.content !== previous.content) sync();
      });
    },
    [editor],
  );

  return (
    <div className="grid w-full gap-4" ref={bindSavedContent}>
      <InputGroup>
        <InputGroupAddon
          align="block-start"
          className="border-b max-[370px]:px-1 max-[370px]:gap-1"
        >
          {editor && (
            <ComposerToolbar
              editor={editor}
              prompts={prompts}
              onPromptAdded={onPromptAdded}
            />
          )}
          <InputGroupButton
            variant="ghost"
            size="icon-xs"
            className={cn(
              'transition-opacity duration-200 max-[370px]:hidden',
              isDirty
                ? 'disabled:opacity-100'
                : 'opacity-40 pointer-events-none',
            )}
            disabled
            aria-label={
              isCurrentlySaving
                ? 'Saving composer'
                : isDirty
                  ? 'Composer has unsaved changes'
                  : 'Composer saved'
            }
          >
            {isCurrentlySaving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="cursor-not-allowed" />
            )}
          </InputGroupButton>
          <InputGroupButton
            variant="ghost"
            size="icon-xs"
            onClick={handleCopy}
            aria-label={copied ? 'Composer text copied' : 'Copy composer text'}
          >
            {copied ? (
              <Check className="size-4 text-emerald-500 animate-in zoom-in duration-200" />
            ) : (
              <IconCopy />
            )}
          </InputGroupButton>
        </InputGroupAddon>

        <div
          className={cn(
            'composer-editor flex-1 self-stretch min-h-50 transition-opacity duration-200',
            isCurrentlySaving && 'opacity-90',
          )}
        >
          {editor ? <EditorContent editor={editor} /> : <div />}
        </div>

        <InputGroupAddon align="block-end" className="border-t">
          <InputGroupText className="min-w-0">
            <SaveStatus
              isDirty={isDirty}
              isPendingSave={isPendingSave}
              isSaving={isSaving}
              lastSavedAt={lastSavedAt}
            />
          </InputGroupText>
          <InputGroupButton
            size="sm"
            className="ml-auto"
            variant="default"
            onClick={onTest}
          >
            Test <IconCornerDownLeft />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
};
