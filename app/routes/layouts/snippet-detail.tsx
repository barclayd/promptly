import { useMemo, useRef } from 'react';
import { Outlet, useParams, useRouteLoaderData } from 'react-router';
import { SidebarLeft } from '~/components/sidebar-left';
import { SiteHeader } from '~/components/site-header';
import {
  SnippetSidebarRight,
  type SnippetSidebarRightHandle,
} from '~/components/snippet-sidebar-right';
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
import { useIsMobile } from '~/hooks/use-mobile';
import type { loader as rootLoader } from '~/root';

type SnippetDetailLoaderData = {
  versions: Version[];
  model: string | null;
  testUserMessage: string;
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

export default function SnippetDetailLayout() {
  const loaderData = useRouteLoaderData<typeof rootLoader>('root');
  const snippetDetailData =
    useRouteLoaderData<SnippetDetailLoaderData>('snippet-detail');
  const params = useParams();
  const isMobile = useIsMobile();

  const versions = snippetDetailData?.versions ?? [];
  const isViewingOldVersion = snippetDetailData?.isViewingOldVersion ?? false;
  const isReadonly = isViewingOldVersion;

  const sidebarRightRef = useRef<SnippetSidebarRightHandle>(null);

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
      {/* Keep the keyed editor mounted when the panels stack. Replacing the
          Outlet at the breakpoint drops pending and in-flight autosaves. */}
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
                key={params.snippetId}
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
          <SnippetSidebarRight
            ref={sidebarRightRef}
            versions={versions}
            isReadonly={isReadonly}
          />
        </ResizablePanel>
      </ResizablePanelGroup>
    </SidebarProvider>
  );
}
