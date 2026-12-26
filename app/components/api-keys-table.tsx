'use client';

import { IconKey, IconTrash } from '@tabler/icons-react';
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
import { formatSettingsDate } from '~/lib/settings-date';
import { cn } from '~/lib/utils';
import { scopeLabels } from '~/lib/validations/settings';

type ApiKey = {
  id: string;
  name: string | null;
  start: string | null;
  prefix: string | null;
  createdAt: number;
  lastRequest: number | null;
  permissions: Record<string, string[]> | null;
};

interface ApiKeysTableProps {
  apiKeys: ApiKey[];
}

const formatKeyPreview = (
  prefix: string | null,
  start: string | null,
): string => {
  const prefixStr = prefix || 'promptly_';
  const prefixLength = prefixStr.length;

  // Extract unique characters after the prefix from the start field
  // Better Auth stores the first N characters of the full key (including prefix)
  const uniqueChars =
    start && start.length > prefixLength ? start.slice(prefixLength) : null;

  // Show unique chars if available, otherwise show asterisks
  const displayChars = uniqueChars || '****';

  return `${prefixStr}${displayChars}${'*'.repeat(16)}`;
};

const permissionsToScopes = (
  permissions: Record<string, string[]> | null,
): string[] => {
  if (!permissions) return [];
  const scopes: string[] = [];
  for (const [resource, actions] of Object.entries(permissions)) {
    for (const action of actions) {
      scopes.push(`${resource}:${action}`);
    }
  }
  return scopes;
};

export const ApiKeysTable = ({ apiKeys }: ApiKeysTableProps) => {
  const fetcher = useFetcher();

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <Table className="@max-4xl/main:block">
        <TableHeader className="@max-4xl/main:sr-only">
          <TableRow className="bg-muted/30 hover:bg-muted/30">
            <TableHead className="font-semibold text-foreground">
              Name
            </TableHead>
            <TableHead className="font-semibold text-foreground">Key</TableHead>
            <TableHead className="font-semibold text-foreground">
              Scopes
            </TableHead>
            <TableHead className="font-semibold text-foreground">
              Created
            </TableHead>
            <TableHead className="font-semibold text-foreground">
              Last Used
            </TableHead>
            <TableHead className="font-semibold text-foreground w-16">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="@max-4xl/main:block">
          {apiKeys.map((apiKey) => {
            const scopes = permissionsToScopes(apiKey.permissions);
            const isDeleting =
              fetcher.state !== 'idle' &&
              fetcher.formData?.get('keyId') === apiKey.id;

            return (
              <TableRow
                key={apiKey.id}
                className={cn(
                  '@max-4xl/main:grid @max-4xl/main:grid-cols-[minmax(0,1fr)_auto] @max-4xl/main:items-center @max-4xl/main:gap-y-2 @max-4xl/main:p-3 @max-4xl/main:[&>td]:p-0 @max-4xl/main:[&>td]:whitespace-normal',
                  isDeleting && 'opacity-50',
                )}
              >
                <TableCell className="py-3 @max-4xl/main:wrap-anywhere">
                  <div className="flex items-center gap-2">
                    <IconKey className="size-4 text-muted-foreground" />
                    <span className="font-medium text-foreground">
                      {apiKey.name || 'Unnamed Key'}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="@max-4xl/main:col-span-full">
                  <code className="text-sm bg-muted px-2 py-1 rounded text-muted-foreground font-mono @max-4xl/main:inline-block @max-4xl/main:max-w-full @max-4xl/main:break-all @max-4xl/main:text-xs">
                    {formatKeyPreview(apiKey.prefix, apiKey.start)}
                  </code>
                </TableCell>
                <TableCell className="@max-4xl/main:col-span-full">
                  <div className="flex flex-wrap gap-1">
                    {scopes.length > 0 ? (
                      scopes.map((scope) => (
                        <Badge
                          key={scope}
                          variant="secondary"
                          className="text-xs @max-4xl/main:max-w-full @max-4xl/main:whitespace-normal @max-4xl/main:wrap-anywhere"
                        >
                          {scopeLabels[scope] || scope}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted-foreground text-sm">
                        No scopes
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground @max-4xl/main:col-span-full @max-4xl/main:text-xs">
                  <span aria-hidden="true" className="@4xl/main:hidden">
                    Created{' '}
                  </span>
                  {formatSettingsDate(apiKey.createdAt)}
                </TableCell>
                <TableCell className="text-muted-foreground @max-4xl/main:col-span-full @max-4xl/main:text-xs">
                  <span aria-hidden="true" className="@4xl/main:hidden">
                    Last used{' '}
                  </span>
                  {apiKey.lastRequest
                    ? formatSettingsDate(apiKey.lastRequest)
                    : 'Never'}
                </TableCell>
                <TableCell className="@max-4xl/main:col-start-2 @max-4xl/main:row-start-1">
                  <fetcher.Form
                    method="post"
                    action="/api/settings/delete-api-key"
                  >
                    <input type="hidden" name="keyId" value={apiKey.id} />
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
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};
