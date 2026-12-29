import {
  IconArrowBackUp,
  IconCopy,
  IconGitCompare,
  IconLink,
  IconShare,
  IconTrash,
  IconWorld,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useLocation, useRouteLoaderData } from 'react-router';
import { toast } from 'sonner';
import { DeletePromptDialog } from '~/components/delete-prompt-dialog';
import { DiscardDraftDialog } from '~/components/discard-draft-dialog';
import { EditPromptDetailsDialog } from '~/components/edit-prompt-details-dialog';
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from '~/components/ui/menubar';
import { useAuthoringDialog } from '~/hooks/use-authoring-dialog';
import { useUndoRedo } from '~/hooks/use-undo-redo';
import { copyText } from '~/lib/clipboard';
import type { loader as rootLoader } from '~/root';

type PromptEditorMenubarProps = {
  prompt: {
    id: string;
    name: string;
    description: string;
  };
  isOwner: boolean;
  discardToVersion: string | null;
};

export const PromptEditorMenubar = ({
  prompt,
  isOwner,
  discardToVersion,
}: PromptEditorMenubarProps) => {
  const { canUndo, canRedo, undo, redo } = useUndoRedo();
  const location = useLocation();
  const role = useRouteLoaderData<typeof rootLoader>('root')?.memberRole;
  const canShare = role === 'owner' || role === 'admin';
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const discard = useAuthoringDialog('prompt', prompt.id);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}${location.pathname}`;
    await copyText(url);
  };

  const handleCopyPromptId = async () => {
    if (!(await copyText(prompt.id))) return;
    toast.success('Prompt ID copied to clipboard', {
      position: 'bottom-center',
    });
  };

  return (
    <Menubar className="w-fit">
      <MenubarMenu>
        <MenubarTrigger>File</MenubarTrigger>
        <MenubarContent>
          <MenubarSub>
            <MenubarSubTrigger>
              <IconShare className="size-4" />
              Share
            </MenubarSubTrigger>
            <MenubarSubContent>
              <MenubarItem onClick={handleCopyLink}>
                <IconLink className="size-4" />
                Copy link
              </MenubarItem>
              <MenubarItem onClick={handleCopyPromptId}>
                <IconCopy className="size-4" />
                Copy Prompt ID
              </MenubarItem>
              {canShare && (
                <>
                  <MenubarSeparator />
                  <MenubarItem asChild>
                    <Link to={`/prompts/${prompt.id}/compare`}>
                      <IconGitCompare />
                      Compare replies for review
                    </Link>
                  </MenubarItem>
                  <MenubarItem asChild>
                    <Link
                      to={`/sharing?prompt=${encodeURIComponent(prompt.id)}`}
                    >
                      <IconWorld />
                      Submit to a collection…
                    </Link>
                  </MenubarItem>
                </>
              )}
            </MenubarSubContent>
          </MenubarSub>
          <MenubarSeparator />
          <MenubarItem
            variant="destructive"
            disabled={!discardToVersion}
            onClick={() => setDiscardDialogOpen(true)}
          >
            <IconArrowBackUp className="size-4" />
            Discard draft
          </MenubarItem>
          <MenubarItem
            variant="destructive"
            disabled={!isOwner}
            onClick={() => setDeleteDialogOpen(true)}
          >
            <IconTrash className="size-4" />
            Delete
          </MenubarItem>
        </MenubarContent>
      </MenubarMenu>
      <MenubarMenu>
        <MenubarTrigger>Edit</MenubarTrigger>
        <MenubarContent>
          <MenubarItem onClick={undo} disabled={!canUndo}>
            Undo <MenubarShortcut>⌘Z</MenubarShortcut>
          </MenubarItem>
          <MenubarItem onClick={redo} disabled={!canRedo}>
            Redo <MenubarShortcut>⇧⌘Z</MenubarShortcut>
          </MenubarItem>
          <MenubarSeparator />
          <MenubarItem onClick={() => setEditDetailsOpen(true)}>
            Edit Details...
          </MenubarItem>
        </MenubarContent>
      </MenubarMenu>
      <EditPromptDetailsDialog
        open={editDetailsOpen}
        onOpenChange={setEditDetailsOpen}
        prompt={prompt}
      />
      <DeletePromptDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        prompt={prompt}
      />
      {discardToVersion && (
        <DiscardDraftDialog
          open={discardDialogOpen}
          onOpenChange={setDiscardDialogOpen}
          name={prompt.name}
          version={discardToVersion}
          discard={discard}
        />
      )}
    </Menubar>
  );
};
