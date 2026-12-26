'use client';

import {
  IconBrain,
  IconBrandGoogle,
  IconBrandOpenai,
  IconTrash,
} from '@tabler/icons-react';
import { useFetcher } from 'react-router';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { useCanManageBilling } from '~/hooks/use-can-manage-billing';
import type { LlmApiKey } from '~/lib/llm-api-key-types';
import { MODEL_PRICING } from '~/lib/model-pricing';
import { formatSettingsDate } from '~/lib/settings-date';
import { cn } from '~/lib/utils';

const providerConfig = {
  openai: {
    label: 'OpenAI',
    icon: IconBrandOpenai,
    badgeClass:
      'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  },
  anthropic: {
    label: 'Anthropic',
    icon: IconBrain,
    badgeClass:
      'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  },
  google: {
    label: 'Google',
    icon: IconBrandGoogle,
    badgeClass:
      'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  },
} as const;

const getModelDisplayName = (modelId: string): string => {
  return MODEL_PRICING[modelId]?.displayName ?? modelId;
};

interface LlmApiKeysTableProps {
  llmApiKeys: LlmApiKey[];
}

export const LlmApiKeysTable = ({ llmApiKeys }: LlmApiKeysTableProps) => {
  const fetcher = useFetcher();
  const { canManageBilling } = useCanManageBilling();

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <Table className="@max-4xl/main:block">
        <TableHeader className="@max-4xl/main:sr-only">
          <TableRow className="bg-muted/30 hover:bg-muted/30">
            <TableHead className="font-semibold text-foreground">
              Name
            </TableHead>
            <TableHead className="font-semibold text-foreground">
              Provider
            </TableHead>
            <TableHead className="font-semibold text-foreground">Key</TableHead>
            <TableHead className="font-semibold text-foreground">
              Models
            </TableHead>
            <TableHead className="font-semibold text-foreground">
              Created
            </TableHead>
            {canManageBilling && (
              <TableHead className="font-semibold text-foreground w-16">
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody className="@max-4xl/main:block">
          {llmApiKeys.map((key) => {
            const config = providerConfig[key.provider];
            const Icon = config.icon;
            const isDeleting =
              fetcher.state !== 'idle' &&
              fetcher.formData?.get('id') === key.id;
            const visibleModels = key.enabledModels.slice(0, 3);
            const extraCount = key.enabledModels.length - 3;

            return (
              <TableRow
                key={key.id}
                className={cn(
                  '@max-4xl/main:grid @max-4xl/main:grid-cols-[minmax(0,1fr)_auto] @max-4xl/main:items-center @max-4xl/main:gap-y-2 @max-4xl/main:p-3 @max-4xl/main:[&>td]:p-0 @max-4xl/main:[&>td]:whitespace-normal',
                  isDeleting && 'opacity-50',
                )}
              >
                <TableCell className="py-3 @max-4xl/main:wrap-anywhere">
                  <span className="font-medium text-foreground">
                    {key.name}
                  </span>
                </TableCell>
                <TableCell className="@max-4xl/main:col-span-full">
                  <Badge
                    variant="secondary"
                    className={`gap-1.5 ${config.badgeClass}`}
                  >
                    <Icon className="size-3.5" />
                    {config.label}
                  </Badge>
                </TableCell>
                <TableCell className="@max-4xl/main:col-span-full">
                  <code className="text-sm bg-muted px-2 py-1 rounded text-muted-foreground font-mono @max-4xl/main:inline-block @max-4xl/main:max-w-full @max-4xl/main:break-all @max-4xl/main:text-xs">
                    ••••{key.keyHint}
                  </code>
                </TableCell>
                <TableCell className="@max-4xl/main:col-span-full">
                  <div className="flex flex-wrap gap-1">
                    {visibleModels.map((modelId) => (
                      <Badge
                        key={modelId}
                        variant="secondary"
                        className="text-xs @max-4xl/main:max-w-full @max-4xl/main:whitespace-normal @max-4xl/main:wrap-anywhere"
                      >
                        {getModelDisplayName(modelId)}
                      </Badge>
                    ))}
                    {extraCount > 0 && (
                      <Badge
                        variant="outline"
                        className="text-xs @max-4xl/main:max-w-full @max-4xl/main:whitespace-normal @max-4xl/main:wrap-anywhere"
                      >
                        +{extraCount} more
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground @max-4xl/main:col-span-full @max-4xl/main:text-xs">
                  <span aria-hidden="true" className="@4xl/main:hidden">
                    Created{' '}
                  </span>
                  {formatSettingsDate(key.createdAt)}
                </TableCell>
                {canManageBilling && (
                  <TableCell className="@max-4xl/main:col-start-2 @max-4xl/main:row-start-1">
                    <fetcher.Form
                      method="post"
                      action="/api/settings/delete-llm-api-key"
                    >
                      <input type="hidden" name="id" value={key.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 @max-4xl/main:size-11"
                        disabled={isDeleting}
                      >
                        <IconTrash className="size-4" />
                        <span className="sr-only">Delete</span>
                      </Button>
                    </fetcher.Form>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};
