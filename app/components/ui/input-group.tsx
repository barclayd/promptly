'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { HighlightedPromptText } from '~/components/highlighted-prompt-text';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';
import { cn } from '~/lib/utils';

function InputGroup({ className, ...props }: React.ComponentProps<'fieldset'>) {
  return (
    <fieldset
      data-slot="input-group"
      className={cn(
        'border-0 p-0 m-0',
        'group/input-group border-input dark:bg-input/30 relative flex w-full items-center rounded-md border shadow-xs transition-[color,box-shadow] outline-none',
        'h-9 min-w-0 has-[>textarea]:h-auto',

        // Variants based on alignment.
        'has-[>[data-align=inline-start]]:[&>input]:pl-2',
        'has-[>[data-align=inline-end]]:[&>input]:pr-2',
        'has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-start]]:[&>input]:pb-3',
        'has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-end]]:[&>input]:pt-3',

        // Focus state.
        'has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50 has-[[data-slot=input-group-control]:focus-visible]:ring-[3px]',

        // Error state.
        'has-[[data-slot][aria-invalid=true]]:ring-destructive/20 has-[[data-slot][aria-invalid=true]]:border-destructive dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40',

        className,
      )}
      {...props}
    />
  );
}

const inputGroupAddonVariants = cva(
  "text-muted-foreground flex h-auto cursor-text items-center justify-center gap-2 py-1.5 text-sm font-medium select-none [&>svg:not([class*='size-'])]:size-4 [&>kbd]:rounded-[calc(var(--radius)-5px)] group-data-[disabled=true]/input-group:opacity-50",
  {
    variants: {
      align: {
        'inline-start':
          'order-first pl-3 has-[>button]:ml-[-0.45rem] has-[>kbd]:ml-[-0.35rem]',
        'inline-end':
          'order-last pr-3 has-[>button]:mr-[-0.45rem] has-[>kbd]:mr-[-0.35rem]',
        'block-start':
          'order-first w-full justify-start px-3 pt-3 [.border-b]:pb-3 group-has-[>input]/input-group:pt-2.5',
        'block-end':
          'order-last w-full justify-start px-3 pb-3 [.border-t]:pt-3 group-has-[>input]/input-group:pb-2.5',
      },
    },
    defaultVariants: {
      align: 'inline-start',
    },
  },
);

function InputGroupAddon({
  className,
  align = 'inline-start',
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }
    e.currentTarget.parentElement?.querySelector('input')?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.currentTarget.parentElement?.querySelector('input')?.focus();
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Click handler focuses input for better UX
    <div
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      {...props}
    />
  );
}

const inputGroupButtonVariants = cva(
  'text-sm shadow-none flex gap-2 items-center',
  {
    variants: {
      size: {
        xs: "h-6 gap-1 px-2 rounded-[calc(var(--radius)-5px)] [&>svg:not([class*='size-'])]:size-3.5 has-[>svg]:px-2",
        sm: 'h-8 px-2.5 gap-1.5 rounded-md has-[>svg]:px-2.5',
        'icon-xs':
          'size-6 rounded-[calc(var(--radius)-5px)] p-0 has-[>svg]:p-0',
        'icon-sm': 'size-8 p-0 has-[>svg]:p-0',
      },
    },
    defaultVariants: {
      size: 'xs',
    },
  },
);

function InputGroupButton({
  className,
  type = 'button',
  variant = 'ghost',
  size = 'xs',
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'size'> &
  VariantProps<typeof inputGroupButtonVariants>) {
  return (
    <Button
      type={type}
      data-size={size}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    />
  );
}

function InputGroupText({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        "text-muted-foreground flex items-center gap-2 text-sm [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function InputGroupInput({
  className,
  ...props
}: React.ComponentProps<'input'>) {
  return (
    <Input
      data-slot="input-group-control"
      className={cn(
        'flex-1 rounded-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent',
        className,
      )}
      {...props}
    />
  );
}

type InputGroupTextareaProps = React.ComponentProps<'textarea'> & {
  highlightVariables?: boolean;
  cursorOverlay?: React.ReactNode;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
  onSelectionChange?: (position: number) => void;
};

function InputGroupTextarea({
  className,
  highlightVariables,
  cursorOverlay,
  textareaRef: externalTextareaRef,
  onSelectionChange,
  ...props
}: InputGroupTextareaProps) {
  const textareaClassName = cn(
    'flex-1 resize-none rounded-none border-0 bg-transparent py-3 shadow-none focus-visible:ring-0 dark:bg-transparent max-h-[80vh] overflow-y-auto',
    className,
  );

  // Auto-resize for browsers that don't support field-sizing-content (Safari)
  const autoResize = (textarea: HTMLTextAreaElement) => {
    if (CSS.supports('field-sizing', 'content')) {
      return;
    }

    textarea.style.height = 'auto';

    const maxHeight = window.innerHeight * 0.8;
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
  };

  // Handle selection change events (cursor position, clicks, arrow keys)
  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    if (onSelectionChange) {
      onSelectionChange(e.currentTarget.selectionStart);
    }
  };

  if (!highlightVariables) {
    return (
      <Textarea
        data-slot="input-group-control"
        className={textareaClassName}
        ref={(el) => {
          if (el) autoResize(el);
          externalTextareaRef?.(el);
        }}
        {...props}
        onInput={(e) => {
          autoResize(e.currentTarget);
          props.onInput?.(e);
        }}
        onSelect={handleSelect}
        onClick={handleSelect}
        onKeyUp={handleSelect}
      />
    );
  }

  let overlayRef: HTMLDivElement | null = null;

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (overlayRef) {
      overlayRef.scrollTop = e.currentTarget.scrollTop;
    }
    props.onScroll?.(e);
  };

  return (
    <div className="relative flex-1 w-full self-stretch max-h-[80vh]">
      <div
        ref={(el) => {
          overlayRef = el;
        }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-y-auto px-3 py-3 text-base text-left md:pointer-fine:text-sm"
      >
        <HighlightedPromptText text={String(props.value ?? '')} />
      </div>
      {cursorOverlay}
      <Textarea
        data-slot="input-group-control"
        className={cn(textareaClassName, 'text-transparent caret-foreground')}
        ref={(el) => {
          if (el) autoResize(el);
          externalTextareaRef?.(el);
        }}
        {...props}
        onScroll={handleScroll}
        onInput={(e) => {
          autoResize(e.currentTarget);
          props.onInput?.(e);
        }}
        onSelect={handleSelect}
        onClick={handleSelect}
        onKeyUp={handleSelect}
      />
    </div>
  );
}

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
};
