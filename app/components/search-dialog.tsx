import { FileText, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '~/components/ui/button';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
} from '~/components/ui/command';

type SearchPrompt = {
  id: string;
  name: string;
  description: string | null;
  folderName: string | null;
  url: string;
};

type SearchDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const SearchDialog = ({ open, onOpenChange }: SearchDialogProps) => {
  const navigate = useNavigate();

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search" />
      <CommandList>
        <PromptResults
          onSelect={(url) => {
            onOpenChange(false);
            navigate(url);
          }}
        />
      </CommandList>
    </CommandDialog>
  );
};

// The dialog mounts its content on open. Keep each request scoped to that
// session so a late response cannot replace results after closing or retrying.
const PromptResults = ({ onSelect }: { onSelect: (url: string) => void }) => {
  const [prompts, setPrompts] = useState<SearchPrompt[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return;
    const controller = new AbortController();
    const { signal } = controller;
    const load = async () => {
      try {
        const response = await fetch('/api/search-prompts', { signal });
        if (!response.ok) throw new Error('Search unavailable');
        const data = (await response.json()) as { prompts: SearchPrompt[] };
        if (!Array.isArray(data.prompts))
          throw new Error('Invalid search results');
        if (!signal.aborted) setPrompts(data.prompts);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    };
    void load();
    return () => controller.abort();
  }, [failed]);

  if (failed) {
    return (
      <div
        role="alert"
        className="flex items-center justify-center gap-2 py-6 text-sm"
      >
        Couldn’t load prompts.
        <Button size="sm" variant="outline" onClick={() => setFailed(false)}>
          Try again
        </Button>
      </div>
    );
  }

  if (!prompts) {
    return (
      <CommandLoading>
        <div className="flex items-center justify-center gap-2 py-6">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading prompts...</span>
        </div>
      </CommandLoading>
    );
  }

  const groups = Object.groupBy(
    prompts,
    (prompt) => prompt.folderName || 'Uncategorized',
  );
  return (
    <>
      <CommandEmpty>No prompts found.</CommandEmpty>
      {Object.entries(groups).map(([folderName, items]) => (
        <CommandGroup key={folderName} heading={folderName}>
          {items?.map((prompt) => (
            <CommandItem
              key={prompt.id}
              value={prompt.id}
              keywords={[prompt.name, prompt.description ?? '']}
              onSelect={() => onSelect(prompt.url)}
            >
              <FileText className="mr-2 h-4 w-4" />
              <div className="flex min-w-0 flex-col">
                <span className="wrap-anywhere">{prompt.name}</span>
                {prompt.description && (
                  <span className="text-muted-foreground text-xs truncate max-w-[400px]">
                    {prompt.description}
                  </span>
                )}
              </div>
            </CommandItem>
          ))}
        </CommandGroup>
      ))}
    </>
  );
};
