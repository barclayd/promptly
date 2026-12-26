import { IconCopy, IconCornerDownLeft } from '@tabler/icons-react';
import { Check, CheckCircle2, InfoIcon, Loader2, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CostCalculatorPopover } from '~/components/cost-calculator-popover';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from '~/components/ui/input-group';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { copyText } from '~/lib/clipboard';
import { cn } from '~/lib/utils';

const getPromptTooltipContent = (title: string) => {
  if (title === 'System Prompt Snippet') {
    return {
      heading: title,
      description:
        'Reusable instructions for a system prompt. Publish the snippet to make it available to prompts in your workspace.',
    };
  }
  if (title === 'System Prompt') {
    return {
      heading: 'System Prompt',
      description:
        "Sets the AI's behavior and personality. Define the tone, rules, and context that apply to every response.",
      tip: 'Keep this static for prompt caching benefits. Place variables in the User Prompt instead.',
    };
  }
  return {
    heading: 'User Prompt',
    description:
      // biome-ignore lint/suspicious/noTemplateCurlyInString: Intentional - describes template syntax to users
      'The message template sent to the AI. Use ${variables} to insert dynamic values at runtime.',
  };
};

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

export const PromptEditor = ({
  title,
  value,
  onChange,
  isDirty,
  isPendingSave,
  isSaving,
  lastSavedAt,
  onTest,
  cursorOverlay,
  textareaRef,
  onSelectionChange,
  disabled,
  costCalculator,
  snippetPicker,
}: {
  title: string;
  value?: string;
  onChange?: (value: string) => void;
  isDirty?: boolean;
  isPendingSave?: boolean;
  isSaving?: boolean;
  lastSavedAt?: number | null;
  onTest?: () => void;
  cursorOverlay?: React.ReactNode;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
  onSelectionChange?: (position: number) => void;
  disabled?: boolean;
  costCalculator?: React.ReactNode;
  snippetPicker?: React.ReactNode;
}) => {
  const isCurrentlySaving = isPendingSave || isSaving;
  const [copied, setCopied] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const openOnTap = useRef(false);
  const about = getPromptTooltipContent(title);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      onTest?.();
    }
  };

  const handleCopy = async () => {
    if (!value) return;
    const success = await copyText(value);
    setCopied(success);
    if (!success) return;
    setTimeout(() => setCopied(false), 5000);
  };

  return (
    <div className="grid w-full gap-4">
      <InputGroup>
        <InputGroupTextarea
          id={`textarea-${title.toLowerCase().replace(/\s+/g, '-')}`}
          placeholder="Prompt text goes here"
          className={cn(
            'min-h-50 transition-opacity duration-200',
            isCurrentlySaving && 'opacity-90',
          )}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          onKeyDown={handleKeyDown}
          highlightVariables
          data-managed-undo
          cursorOverlay={cursorOverlay}
          textareaRef={textareaRef}
          onSelectionChange={onSelectionChange}
          disabled={disabled}
        />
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
        <InputGroupAddon align="block-start" className="border-b">
          <InputGroupText className="font-mono font-medium">
            {title}
          </InputGroupText>
          <div className="grow" />
          {snippetPicker}
          <Tooltip open={aboutOpen} onOpenChange={setAboutOpen}>
            <TooltipTrigger
              asChild
              onPointerDown={(event) => {
                // Radix closes an open tooltip on pointer down. Only open it
                // after a completed tap, so scrolling past the icon is safe.
                openOnTap.current = event.pointerType === 'touch' && !aboutOpen;
              }}
              onClick={(event) => {
                if (!openOnTap.current) return;
                openOnTap.current = false;
                event.preventDefault();
                setAboutOpen(true);
              }}
            >
              <InputGroupButton
                variant="ghost"
                size="icon-xs"
                aria-label={`About ${title}`}
              >
                <InfoIcon />
              </InputGroupButton>
            </TooltipTrigger>
            <TooltipContent
              side="bottom"
              className="max-w-72 p-3"
              collisionPadding={8}
              sideOffset={4}
            >
              <p className="text-sm font-medium leading-none">
                {about.heading}
              </p>
              <p className="mt-2 text-sm leading-relaxed opacity-90">
                {about.description}
              </p>
              {about.tip && (
                <p className="mt-2.5 border-t border-white/10 pt-2.5 text-xs leading-relaxed opacity-70">
                  {about.tip}
                </p>
              )}
            </TooltipContent>
          </Tooltip>
          {costCalculator ?? (
            <CostCalculatorPopover title={title} value={value ?? ''} />
          )}
          <InputGroupButton
            variant="ghost"
            size="icon-xs"
            className={cn(
              'transition-opacity duration-200',
              isDirty
                ? 'disabled:opacity-100'
                : 'opacity-40 pointer-events-none',
            )}
            aria-label={
              isCurrentlySaving
                ? `Saving ${title}`
                : isDirty
                  ? `${title} has unsaved changes`
                  : `${title} saved`
            }
            disabled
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
            aria-label={copied ? `${title} copied` : `Copy ${title}`}
          >
            {copied ? (
              <Check className="size-4 text-emerald-500 animate-in zoom-in duration-200" />
            ) : (
              <IconCopy />
            )}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
};
