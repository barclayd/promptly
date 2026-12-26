'use client';

import { IconTag } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useFetcher } from 'react-router';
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
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '~/components/ui/item';
import { Label } from '~/components/ui/label';
import { VersionInput } from '~/components/ui/version-input';

type ActionData = { error?: string; success?: boolean };

type PublishSnippetDialogProps = {
  children: React.ReactNode;
  snippetId: string;
  suggestedVersion: string;
  lastPublishedVersion: string | null;
  disabled?: boolean;
};

export const PublishSnippetDialog = ({
  children,
  snippetId,
  suggestedVersion,
  lastPublishedVersion,
  disabled,
}: PublishSnippetDialogProps) => {
  const fetcher = useFetcher<ActionData>();
  const isSubmitting = fetcher.state !== 'idle';
  const [version, setVersion] = useState(suggestedVersion);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setVersion(suggestedVersion);
  }, [suggestedVersion]);

  useEffect(() => {
    if (fetcher.data?.success) {
      setOpen(false);
    }
  }, [fetcher.data]);

  const handleOpenChange = (isOpen: boolean) => {
    if (isSubmitting) return;
    setOpen(isOpen);
    if (!isOpen) {
      fetcher.reset();
      setVersion(suggestedVersion);
    }
  };

  const isFirstPublish = lastPublishedVersion === null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild disabled={disabled}>
        {children}
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-md"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <fetcher.Form method="post" action="/api/snippets/publish">
          <input type="hidden" name="snippetId" value={snippetId} />
          <input type="hidden" name="version" value={version} />
          <DialogHeader>
            <DialogTitle>Publish version</DialogTitle>
            <DialogDescription>
              Publishing makes this version available for use in prompts.
            </DialogDescription>
          </DialogHeader>
          <div className="py-6">
            <Item variant="outline">
              <ItemMedia variant="icon">
                <IconTag size={16} />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Version {version || '?.?.?'}</ItemTitle>
                <ItemDescription>
                  {isFirstPublish
                    ? 'Initial release'
                    : 'Minor version bump \u2014 content updated'}
                </ItemDescription>
              </ItemContent>
            </Item>
            <div className="mt-6 space-y-2">
              <Label>Version number</Label>
              <VersionInput
                value={version}
                onChange={setVersion}
                autoFocus={open}
              />
              {!isSubmitting && fetcher.data?.error && (
                <p role="alert" className="text-destructive text-sm">
                  {fetcher.data.error}
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button" disabled={isSubmitting}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={isSubmitting || disabled || !version}
            >
              {isSubmitting ? 'Publishing...' : 'Publish'}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
};
