'use client';

import { IconDotsVertical, IconEye } from '@tabler/icons-react';
import { useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '~/components/ui/pagination';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';

export type Version = {
  major: number | null;
  minor: number | null;
  patch: number | null;
  updated_at: number | null;
  updated_by: string | null;
  published_at: number | null;
  published_by: string | null;
  created_by: string | null;
};

const formatVersion = (v: Version): string | null => {
  if (v.major === null || v.minor === null || v.patch === null) {
    return null;
  }
  return `${v.major}.${v.minor}.${v.patch}`;
};

// Browser locale data can join the date and time differently even in UTC.
// Use the same fixed UTC text through hydration, then display local time.
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const subscribeDate = () => () => {};
const VersionDate = ({ timestamp }: { timestamp: number }) => {
  const date = new Date(timestamp);
  const iso = date.toISOString();
  const formatted = useSyncExternalStore(
    subscribeDate,
    () =>
      date.toLocaleDateString('en-GB', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    () =>
      `${date.getUTCDate()} ${months[date.getUTCMonth()]}, ${iso.slice(11, 16)}`,
  );
  return <time dateTime={iso}>{formatted}</time>;
};

const ViewVersionAction = ({ to }: { to: string }) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="data-[state=open]:bg-muted text-muted-foreground size-6 p-0"
          size="icon"
        >
          <IconDotsVertical className="size-3.5" />
          <span className="sr-only">Open menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-32">
        <DropdownMenuItem asChild>
          <Link to={to} preventScrollReset>
            <IconEye className="size-3.5" />
            View version
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const Status = ({ version }: { version: Version }) => (
  <Badge
    variant={version.published_at ? 'default' : 'outline'}
    className="text-[10px] px-1.5 py-0 font-normal whitespace-nowrap @max-[10rem]:px-1"
  >
    {version.published_at ? 'Published' : 'Draft'}
  </Badge>
);

const VersionDetails = ({ version }: { version: Version }) => (
  <details className="text-xs text-muted-foreground @xl:hidden">
    <summary className="cursor-pointer py-0.5">
      {version.updated_at ? (
        <>
          <span className="sr-only">Last updated </span>
          <VersionDate timestamp={version.updated_at} />
        </>
      ) : (
        'Details'
      )}
    </summary>
    <dl className="grid gap-1 py-1 wrap-anywhere">
      <div>
        <dt>Last updated by</dt>
        <dd className="text-foreground">{version.updated_by ?? '-'}</dd>
      </div>
      {version.published_at && (
        <div>
          <dt>Published</dt>
          <dd className="text-foreground">
            <VersionDate timestamp={version.published_at} />
            <br />
            {version.published_by ?? '-'}
          </dd>
        </div>
      )}
      <div>
        <dt>Created by</dt>
        <dd className="text-foreground">{version.created_by ?? '-'}</dd>
      </div>
    </dl>
  </details>
);

const VersionEvent = ({
  timestamp,
  name,
}: {
  timestamp: number | null;
  name: string | null;
}) => (
  <TableCell className="hidden h-9 w-[130px] px-2 py-1.5 @xl:table-cell">
    <div className="flex flex-col gap-0.5 text-muted-foreground">
      <span className="text-xs">
        {timestamp ? <VersionDate timestamp={timestamp} /> : '-'}
      </span>
      {name && (
        <span title={name} className="text-[10px] truncate max-w-[100px]">
          {name}
        </span>
      )}
    </div>
  </TableCell>
);

const pageSize = 5;

export const VersionsTable = ({ versions }: { versions: Version[] }) => {
  const { pathname, search } = useLocation();
  if (!versions.length) {
    return (
      <div className="px-2 py-4 text-sm text-muted-foreground">
        No versions yet.
      </div>
    );
  }

  // Start on the selected page for deep links, Back and Forward. A loader
  // refresh for the same location should keep the user's pagination choice.
  return <VersionHistory key={pathname + search} versions={versions} />;
};

const VersionHistory = ({ versions }: { versions: Version[] }) => {
  const { pathname, hash } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const currentVersion = searchParams.get('version');
  const selected = versions.findIndex(
    (version) => formatVersion(version) === currentVersion,
  );
  const [page, setPage] = useState<number>();
  const totalPages = Math.ceil(versions.length / pageSize);
  const currentPage = Math.min(
    totalPages - 1,
    page ?? Math.floor(Math.max(0, selected) / pageSize),
  );
  const startIndex = currentPage * pageSize;
  const pageRows = versions.slice(startIndex, startIndex + pageSize);

  return (
    <div className="@container px-2 py-2">
      <div className="rounded-md border overflow-hidden">
        <Table
          className="table-fixed @xl:table-auto"
          aria-label="Version history"
        >
          <TableHeader className="hidden @xl:table-header-group">
            <TableRow className="hover:bg-transparent">
              {[
                'Version',
                'Status',
                'Last Updated',
                'Published',
                'Created By',
                '',
              ].map((label) => (
                <TableHead key={label} className="h-8 px-2 first:pl-3 text-xs">
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((version, index) => {
              const label = formatVersion(version);
              const params = new URLSearchParams(searchParams);
              if (label) params.set('version', label);
              else params.delete('version');
              const to = pathname + (params.size ? `?${params}` : '') + hash;
              const isCurrent =
                startIndex + index === (currentVersion ? selected : 0);
              return (
                <TableRow
                  key={label ?? 'draft'}
                  data-state={isCurrent ? 'selected' : undefined}
                  className="cursor-pointer"
                  onClick={(event) => {
                    // Links, the menu portal and the disclosure own their clicks.
                    if (
                      event.target instanceof Element &&
                      event.target.closest('a,button,details')
                    )
                      return;
                    navigate(to, { preventScrollReset: true });
                  }}
                >
                  <TableCell className="h-9 px-2 py-1 whitespace-normal @max-[10rem]:px-1 @xl:w-[60px] @xl:pl-3">
                    <div className="flex items-center flex-wrap gap-1 min-h-6 @max-[10rem]:gap-0.5">
                      <Link
                        to={to}
                        preventScrollReset
                        aria-current={isCurrent ? 'page' : undefined}
                        className="font-mono text-xs hover:underline wrap-anywhere @xl:whitespace-nowrap"
                      >
                        {label ?? 'Latest'}
                      </Link>
                      <span className="@xl:hidden">
                        <Status version={version} />
                      </span>
                      {label && (
                        <div className="ml-auto @xl:hidden">
                          <ViewVersionAction to={to} />
                        </div>
                      )}
                    </div>
                    <VersionDetails version={version} />
                  </TableCell>
                  <TableCell className="hidden h-9 w-[70px] px-2 py-1.5 @xl:table-cell">
                    <Status version={version} />
                  </TableCell>
                  <VersionEvent
                    timestamp={version.updated_at}
                    name={version.updated_by ?? '-'}
                  />
                  <VersionEvent
                    timestamp={version.published_at}
                    name={
                      version.published_at
                        ? (version.published_by ?? '-')
                        : null
                    }
                  />
                  <TableCell className="hidden h-9 px-2 py-1.5 @xl:table-cell">
                    <span
                      className="text-xs text-muted-foreground truncate block max-w-[100px]"
                      title={version.created_by ?? undefined}
                    >
                      {version.created_by ?? '-'}
                    </span>
                  </TableCell>
                  <TableCell className="hidden h-9 w-[40px] px-2 py-1.5 @xl:table-cell">
                    {label && <ViewVersionAction to={to} />}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {totalPages > 1 && (
        <Pagination className="pt-2">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 0}
              />
            </PaginationItem>
            <PaginationItem className="px-1 text-xs tabular-nums @min-[18rem]:hidden">
              {currentPage + 1} / {totalPages}
            </PaginationItem>
            {(() => {
              const pages: (number | 'ellipsis')[] = [];

              if (totalPages <= 5) {
                for (let i = 0; i < totalPages; i++) {
                  pages.push(i);
                }
              } else {
                pages.push(0);
                if (currentPage > 2) {
                  pages.push('ellipsis');
                }
                const start = Math.max(1, currentPage - 1);
                const end = Math.min(totalPages - 2, currentPage + 1);
                for (let i = start; i <= end; i++) {
                  pages.push(i);
                }
                if (currentPage < totalPages - 3) {
                  pages.push('ellipsis');
                }
                pages.push(totalPages - 1);
              }

              return pages.map((page, idx) =>
                page === 'ellipsis' ? (
                  <PaginationItem
                    className="hidden @min-[18rem]:block"
                    key={
                      idx < pages.length / 2 ? 'ellipsis-start' : 'ellipsis-end'
                    }
                  >
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem
                    key={page}
                    className="hidden @min-[18rem]:block"
                  >
                    <PaginationLink
                      isActive={currentPage === page}
                      onClick={() => setPage(page)}
                    >
                      {page + 1}
                    </PaginationLink>
                  </PaginationItem>
                ),
              );
            })()}
            <PaginationItem>
              <PaginationNext
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === totalPages - 1}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
};
