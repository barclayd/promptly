import { useMemo, useRef } from 'react';
import { Outlet, useParams, useRouteLoaderData } from 'react-router';
import {
  ComposerSidebarRight,
  type ComposerSidebarRightHandle,
} from '~/components/composer-sidebar-right';
import { SidebarLeft } from '~/components/sidebar-left';
import { SiteHeader } from '~/components/site-header';
import { TrialBanner } from '~/components/trial-banner';
import {
  type LayoutStorage,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  useDefaultLayout,
} from '~/components/ui/resizable';
import { SidebarInset, SidebarProvider } from '~/components/ui/sidebar';
import type { Version } from '~/components/versions-table';
import { useAuthoringReadOnly } from '~/hooks/use-browser-authoring';
import { useIsMobile } from '~/hooks/use-mobile';
import type { BrowserAuthoringDocument } from '~/lib/authoring/browser-types';
import type { loader as rootLoader } from '~/root';

type ComposerDetailLoaderData = {
  authoring: BrowserAuthoringDocument;
  versionNotFound: boolean;
  versions: Version[];
  isViewingOldVersion?: boolean;
};

const LAYOUT_COOKIE_NAME = 'panel-layout';

const createCookieStorage = (serverCookie: string | null): LayoutStorage => ({
  getItem: (key: string) => {
    if (typeof document === 'undefined') {
      return serverCookie;
    }

    const cookies = document.cookie.split(';');
    for (const cookie of cookies) {
      const [name, value] = cookie.trim().split('=');
      if (name === key) {
        return value;
      }
    }
    return null;
  },
  setItem: (key: string, value: string) => {
    if (typeof document !== 'undefined') {
      // biome-ignore lint/suspicious/noDocumentCookie: Cookie Store API has limited browser support
      document.cookie = `${key}=${value}; path=/; max-age=31536000`;
    }
  },
});

export default function ComposerDetailLayout() {
  const loaderData = useRouteLoaderData<typeof rootLoader>('root');
  const composerDetailData =
    useRouteLoaderData<ComposerDetailLoaderData>('composer-detail');
  const params = useParams();
  const isMobile = useIsMobile();

  const versions = composerDetailData?.versions ?? [];
  const isViewingOldVersion = composerDetailData?.isViewingOldVersion ?? false;
  const authoringReadOnly = useAuthoringReadOnly(composerDetailData?.authoring);
  const isReadonly =
    authoringReadOnly ||
    Boolean(composerDetailData?.versionNotFound) ||
    isViewingOldVersion;

  const sidebarRightRef = useRef<ComposerSidebarRightHandle>(null);

  const cookieStorage = useMemo(
    () => createCookieStorage(loaderData?.serverLayoutCookie ?? null),
    [loaderData?.serverLayoutCookie],
  );

  const { defaultLayout, onLayoutChange } = useDefaultLayout({
    id: LAYOUT_COOKIE_NAME,
    storage: cookieStorage,
  });

  return (
    <SidebarProvider
      editorLayout
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 12)',
        } as React.CSSProperties
      }
    >
      <SidebarLeft variant="inset" />
      {/* Keep the keyed editor mounted when the panels stack. This keeps
          the current text selection and editor focus through rotation. */}
      <ResizablePanelGroup
        orientation="horizontal"
        disabled={isMobile}
        className="flex-1 min-h-svh max-md:block! max-md:h-auto! max-md:overflow-clip! md:max-h-svh"
        defaultLayout={defaultLayout}
        onLayoutChange={isMobile ? undefined : onLayoutChange}
      >
        <ResizablePanel
          id="main-content"
          defaultSize="75%"
          minSize="50%"
          className="max-md:overflow-visible! md:h-full md:overflow-hidden"
        >
          <SidebarInset className="max-md:overflow-x-clip md:h-full">
            <div className="sticky top-0 z-50 md:contents">
              <TrialBanner />
              <SiteHeader />
            </div>
            <div className="flex-1 md:overflow-y-auto">
              <Outlet
                key={params.composerId}
                context={{
                  triggerTest: () => sidebarRightRef.current?.triggerTest(),
                }}
              />
            </div>
          </SidebarInset>
        </ResizablePanel>
        <ResizableHandle withHandle className="max-md:hidden" />
        <ResizablePanel
          id="sidebar-right"
          defaultSize="25%"
          minSize="25%"
          className="md:flex md:h-full md:flex-col md:overflow-hidden"
        >
          <ComposerSidebarRight
            ref={sidebarRightRef}
            versions={versions}
            isReadonly={isReadonly}
          />
        </ResizablePanel>
      </ResizablePanelGroup>
    </SidebarProvider>
  );
}
