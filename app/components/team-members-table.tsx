'use client';

import { IconCrown, IconShieldCheck, IconUser } from '@tabler/icons-react';
import { useMemo, useRef, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { roleLabels } from '~/lib/validations/team';

type Member = {
  id: string;
  userId: string;
  role: 'member' | 'admin' | 'owner';
  createdAt: Date | string | number;
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
};

interface TeamMembersTableProps {
  members: Member[];
  currentUserId?: string;
}

const getInitials = (name: string) => {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

const getRoleBadgeVariant = (role: string) => {
  switch (role) {
    case 'owner':
      return 'default';
    case 'admin':
      return 'secondary';
    default:
      return 'outline';
  }
};

const getRoleIcon = (role: string) => {
  switch (role) {
    case 'owner':
      return <IconCrown className="size-3" />;
    case 'admin':
      return <IconShieldCheck className="size-3" />;
    default:
      return <IconUser className="size-3" />;
  }
};

const PAGE_SIZE = 25;

export const TeamMembersTable = ({
  members,
  currentUserId,
}: TeamMembersTableProps) => {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const firstNewRow = useRef<number | null>(null);
  const sortedMembers = useMemo(() => {
    const roleOrder = { owner: 0, admin: 1, member: 2 };
    return [...members].sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);
  }, [members]);
  const largeTeam = members.length > PAGE_SIZE;
  const search = largeTeam ? query.trim().toLowerCase() : '';
  const matches = search
    ? sortedMembers.filter(
        ({ user, role }) =>
          user.name.toLowerCase().includes(search) ||
          user.email.toLowerCase().includes(search) ||
          role.includes(search),
      )
    : sortedMembers;
  const visible = matches.slice(0, limit);
  const expand = (count: number) => {
    firstNewRow.current = limit;
    setLimit(count);
  };

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      {largeTeam && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3">
          <Input
            type="search"
            aria-label="Search team members"
            placeholder="Search by name, email or role"
            className="max-w-xs"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(PAGE_SIZE);
            }}
          />
          <span aria-live="polite" className="text-sm text-muted-foreground">
            {matches.length === 0
              ? 'No matching members'
              : `${visible.length} of ${matches.length} ${matches.length === 1 ? 'member' : 'members'}`}
          </span>
        </div>
      )}
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30 hover:bg-muted/30">
            <TableHead className="font-semibold text-foreground">
              Member
            </TableHead>
            <TableHead className="font-semibold text-foreground">
              Role
            </TableHead>
            <TableHead className="font-semibold text-foreground">
              Joined
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((member, index) => {
            const isCurrentUser = member.userId === currentUserId;
            return (
              <TableRow
                key={member.id}
                tabIndex={-1}
                ref={(row) => {
                  if (row && index === firstNewRow.current) {
                    firstNewRow.current = null;
                    row.focus();
                  }
                }}
                className={isCurrentUser ? 'bg-muted/20' : ''}
              >
                <TableCell className="py-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-9 border border-border shadow-sm">
                      {member.user.image ? (
                        <AvatarImage
                          src={member.user.image}
                          alt={member.user.name}
                          className="object-cover"
                        />
                      ) : null}
                      <AvatarFallback className="bg-gradient-to-br from-muted to-accent text-muted-foreground text-xs font-medium">
                        {getInitials(member.user.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col min-w-0">
                      <span className="font-medium text-foreground truncate">
                        {member.user.name}
                        {isCurrentUser && (
                          <span className="text-muted-foreground font-normal ml-1.5">
                            (you)
                          </span>
                        )}
                      </span>
                      <span className="text-sm text-muted-foreground truncate">
                        {member.user.email}
                      </span>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={getRoleBadgeVariant(member.role)}
                    className="gap-1"
                  >
                    {getRoleIcon(member.role)}
                    {roleLabels[member.role] || member.role}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {new Date(member.createdAt).toLocaleDateString('en-GB', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {limit < matches.length && (
        <div className="flex items-center gap-2 border-t p-3">
          {limit + PAGE_SIZE < matches.length && (
            <Button variant="outline" onClick={() => expand(limit + PAGE_SIZE)}>
              Show more
            </Button>
          )}
          <Button variant="ghost" onClick={() => expand(matches.length)}>
            Show all
          </Button>
        </div>
      )}
    </div>
  );
};
