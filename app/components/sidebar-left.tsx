'use client';

import {
  IconCamera,
  IconChartBar,
  IconFileAi,
  IconFileDescription,
  IconFiles,
  IconFileText,
  IconHelp,
  IconHistory,
  IconPuzzle,
  IconSearch,
  IconSettings,
  IconShare,
  IconUsers,
} from '@tabler/icons-react';
import type * as React from 'react';
import { useCallback, useEffect, useRef } from 'react';
import {
  NavLink,
  useLocation,
  useNavigate,
  useRouteLoaderData,
} from 'react-router';
import { NavDocuments } from '~/components/nav-documents';
import { NavMain } from '~/components/nav-main';
import { NavSecondary } from '~/components/nav-secondary';
import { NavUser } from '~/components/nav-user';
import { OnboardingProgressWidget } from '~/components/onboarding/onboarding-progress-widget';
import { useStartOnboarding } from '~/components/onboarding/onboarding-provider';
import { SubscriptionBadge } from '~/components/subscription-badge';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '~/components/ui/sidebar';
import { useRecentsContext } from '~/context/recents-context';
import { clearOnboardingProgress } from '~/hooks/use-onboarding-progress';
import { resetOnboarding } from '~/hooks/use-onboarding-tour';
import type { loader as rootLoader } from '~/root';

const data = {
  navMain: [
    {
      title: 'Analytics',
      url: '/analytics',
      icon: IconChartBar,
    },
    {
      title: 'Prompts',
      url: '/prompts',
      icon: IconFileAi,
    },
    {
      title: 'Composers',
      url: '/composers',
      icon: IconFiles,
    },
    {
      title: 'Snippets',
      url: '/snippets',
      icon: IconPuzzle,
    },
    {
      title: 'Team',
      url: '/team',
      icon: IconUsers,
    },
    {
      title: 'Sharing',
      url: '/sharing',
      icon: IconShare,
    },
  ],
  navClouds: [
    {
      title: 'Capture',
      icon: IconCamera,
      isActive: true,
      url: '#',
      items: [
        {
          title: 'Active Proposals',
          url: '#',
        },
        {
          title: 'Archived',
          url: '#',
        },
      ],
    },
    {
      title: 'Proposal',
      icon: IconFileDescription,
      url: '#',
      items: [
        {
          title: 'Active Proposals',
          url: '#',
        },
        {
          title: 'Archived',
          url: '#',
        },
      ],
    },
    {
      title: 'Prompts',
      icon: IconFileAi,
      url: '#',
      items: [
        {
          title: 'Active Proposals',
          url: '#',
        },
        {
          title: 'Archived',
          url: '#',
        },
      ],
    },
  ],
  navSecondary: [
    {
      title: 'Activity',
      url: '/activity',
      icon: IconHistory,
    },
    {
      title: 'Settings',
      url: '/settings',
      icon: IconSettings,
    },
    {
      title: 'Help',
      url: '#',
      icon: IconHelp,
    },
    {
      title: 'Search',
      url: '#',
      icon: IconSearch,
    },
  ],
};

export const SidebarLeft = ({
  ...props
}: React.ComponentProps<typeof Sidebar>) => {
  const rootData = useRouteLoaderData<typeof rootLoader>('root');
  const { recents } = useRecentsContext();
  const { start: startOnboarding } = useStartOnboarding();
  const navigate = useNavigate();
  const { setOpenMobile } = useSidebar();
  const { key } = useLocation();
  const previousEntry = useRef(key);

  // The dashboard layout stays mounted when switching sections. Close the
  // mobile sheet once navigation commits, including Back and Forward.
  useEffect(() => {
    if (previousEntry.current !== key) setOpenMobile(false);
    previousEntry.current = key;
  }, [key, setOpenMobile]);

  const userId = rootData?.user?.id;
  const firstName = rootData?.user?.name?.split(' ')[0] ?? null;

  const user = {
    name: rootData?.user?.name ?? 'Guest',
    email: rootData?.user?.email ?? '',
    avatar: rootData?.user?.image ?? undefined,
  };

  // Transform recents to NavDocuments format
  const recentItems = recents.map((r) => ({
    promptId: r.promptId,
    name: r.promptName ?? r.snippetName ?? '',
    url: r.url,
    icon:
      r.type === 'composer'
        ? IconFiles
        : r.type === 'snippet'
          ? IconPuzzle
          : IconFileText,
    folderName: r.folderName,
    version: r.version,
  }));

  const handleHelpClick = useCallback(() => {
    if (userId) {
      resetOnboarding(userId);
      clearOnboardingProgress(userId);
    }
    navigate('/dashboard');
    setTimeout(() => {
      startOnboarding(firstName);
    }, 500);
  }, [userId, firstName, navigate, startOnboarding]);

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <NavLink to="/dashboard" className="flex items-center gap-2">
                <img
                  src="https://images.keepfre.sh/app/icons/promptly/promptly-light_64x64.webp"
                  alt=""
                  className="!size-7 dark:hidden"
                />
                <img
                  src="https://images.keepfre.sh/app/icons/promptly/promptly_64x_64.webp"
                  alt=""
                  className="!size-7 hidden dark:block"
                />
                <span className="text-base font-semibold">Promptly</span>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain key={key} items={data.navMain} />
        {recentItems.length > 0 && <NavDocuments items={recentItems} />}
        <div className="mt-auto">
          <OnboardingProgressWidget userId={userId} firstName={firstName} />
          <NavSecondary
            items={data.navSecondary}
            onHelpClick={handleHelpClick}
          />
        </div>
      </SidebarContent>
      <SidebarFooter>
        <SubscriptionBadge />
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
};
