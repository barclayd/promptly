'use client';

import { useState } from 'react';
import { useFetcher, useLocation } from 'react-router';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';

type ActionData = {
  errors?: { name?: string[]; description?: string[]; _form?: string[] };
};

type CreateSnippetDialogProps = {
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const CreateSnippetDialog = ({
  children,
  open: controlledOpen,
  onOpenChange,
}: CreateSnippetDialogProps) => {
  const fetcher = useFetcher<ActionData>();
  const location = useLocation();
  const [internalOpen, setInternalOpen] = useState(false);
  const dialogOpen = controlledOpen ?? internalOpen;
  const setDialogOpen = onOpenChange ?? setInternalOpen;
  const isSubmitting = fetcher.state !== 'idle';
  const errors = isSubmitting ? undefined : fetcher.data?.errors;
  const changeOpen = (next: boolean) => {
    if (isSubmitting) return;
    if (!next) fetcher.reset();
    setDialogOpen(next);
  };

  return (
    <Dialog key={location.key} open={dialogOpen} onOpenChange={changeOpen}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent className="sm:max-w-106.25">
        <fetcher.Form method="post" action="/api/snippets/create">
          <DialogHeader>
            <DialogTitle>Create a new snippet</DialogTitle>
            <DialogDescription>
              Create a reusable system prompt snippet that can be composed into
              multiple prompts.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="snippet-name">Name</Label>
              <Input
                disabled={isSubmitting}
                id="snippet-name"
                name="name"
                placeholder="e.g. Brand Voice Guidelines"
                autoFocus
              />
              {errors?.name && (
                <p className="text-destructive text-sm">{errors.name[0]}</p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="snippet-description">
                Description (optional)
              </Label>
              <Textarea
                disabled={isSubmitting}
                id="snippet-description"
                name="description"
                rows={3}
                placeholder="What does this snippet do?"
              />
              {errors?.description && (
                <p className="text-destructive text-sm">
                  {errors.description[0]}
                </p>
              )}
            </div>
          </div>
          {errors?._form && (
            <p role="alert" className="text-destructive text-sm">
              {errors._form[0]}
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button" disabled={isSubmitting}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create'}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
};
