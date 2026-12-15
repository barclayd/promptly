import { IconKey } from '@tabler/icons-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ApiKeysEmptyState } from '~/components/api-keys-empty-state';
import { ApiKeysTable } from '~/components/api-keys-table';
import { BillingSection } from '~/components/billing/billing-section';
import { CreateApiKeyDialog } from '~/components/create-api-key-dialog';
import { CreateLlmApiKeyDialog } from '~/components/create-llm-api-key-dialog';
import { LlmApiKeysEmptyState } from '~/components/llm-api-keys-empty-state';
import { LlmApiKeysTable } from '~/components/llm-api-keys-table';
import { McpSettings } from '~/components/mcp-settings';
import { Button } from '~/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import {
  authContext,
  cloudflareContext,
  orgContext,
  userContext,
} from '~/context';
import { useSubscription } from '~/hooks/use-subscription';
import { getLlmApiKeysForOrg } from '~/lib/llm-api-keys.server';
import {
  getMcpUrl,
  isMcpAuthoringEnabled,
  isMcpEnabled,
} from '~/lib/mcp/config.server';
import {
  listMcpConnections,
  McpConnectionError,
} from '~/lib/mcp/connections.server';
import { listExternalMcpServers } from '~/lib/mcp/external-servers.server';
import { getMemberRole } from '~/lib/subscription.server';
import type { Route } from './+types/settings';

type ApiKey = {
  id: string;
  name: string | null;
  start: string | null;
  prefix: string | null;
  referenceId: string;
  createdAt: Date;
  lastRequest: Date | null;
  permissions: Record<string, string[]> | null;
  metadata: Record<string, unknown> | null;
};

// biome-ignore lint/correctness/noEmptyPattern: react router default
export const meta = ({}: Route.MetaArgs) => [
  { title: 'Settings | Promptly' },
  {
    name: 'description',
    content: 'Manage your Promptly account settings and API keys',
  },
];

export const loader = async ({ request, context }: Route.LoaderArgs) => {
  const org = context.get(orgContext);
  const currentUser = context.get(userContext);

  if (!org || !currentUser) {
    throw new Response('Unauthorized', { status: 403 });
  }

  const auth = context.get(authContext);
  const { env } = context.get(cloudflareContext);
  const db = env.promptly;

  const role = await getMemberRole(db, currentUser.id, org.organizationId);
  if (!role) throw new Response('Forbidden', { status: 403 });

  // Better Auth restricts organisation API keys to owners. MCP is available to every member.
  const canManageApiKeys = role === 'owner';
  const canManageLlmApiKeys = role === 'owner' || role === 'admin';
  const mcpEnabled = isMcpEnabled(env);
  const [apiKeysResult, llmApiKeys, mcpConnections] = await Promise.all([
    canManageApiKeys
      ? auth.api.listApiKeys({
          headers: request.headers,
          query: { organizationId: org.organizationId },
        })
      : null,
    canManageLlmApiKeys ? getLlmApiKeysForOrg(db, org.organizationId) : [],
    mcpEnabled
      ? listMcpConnections(db, currentUser.id).catch((error: unknown) => {
          if (
            error instanceof McpConnectionError &&
            error.code === 'workspace_unavailable'
          )
            return null;
          throw error;
        })
      : null,
  ]);

  const workspaceUnavailable =
    mcpEnabled &&
    mcpConnections?.workspace.organizationId !== org.organizationId;
  const mcpServers =
    !workspaceUnavailable && mcpConnections?.canManageWorkspaceConnections
      ? await listExternalMcpServers(db, org.organizationId)
      : [];

  // Better Auth v1.5.4 returns { apiKeys: [...], total: N }
  const organizationApiKeys: ApiKey[] = Array.isArray(apiKeysResult?.apiKeys)
    ? apiKeysResult.apiKeys
    : [];

  // Transform to the format expected by the table
  const transformedKeys = organizationApiKeys.map((key) => ({
    id: key.id,
    name: key.name,
    start: key.start,
    prefix: key.prefix,
    createdAt:
      key.createdAt instanceof Date ? key.createdAt.getTime() : key.createdAt,
    lastRequest:
      key.lastRequest instanceof Date
        ? key.lastRequest.getTime()
        : key.lastRequest,
    permissions: key.permissions
      ? typeof key.permissions === 'string'
        ? JSON.parse(key.permissions)
        : key.permissions
      : null,
  }));

  return {
    canManageApiKeys,
    canManageLlmApiKeys,
    apiKeys: transformedKeys,
    llmApiKeys,
    organizationId: org.organizationId,
    organizationName: org.organizationName,
    mcp: workspaceUnavailable
      ? null
      : {
          serverUrl: getMcpUrl(env),
          enabled: mcpEnabled,
          authoringEnabled: isMcpAuthoringEnabled(env),
          canManageWorkspaceConnections:
            mcpConnections?.canManageWorkspaceConnections ?? false,
          connections:
            mcpConnections?.connections.map((connection) => ({
              ...connection,
              canRevoke:
                connection.revokedAt === null &&
                (connection.userId === currentUser.id ||
                  mcpConnections.canManageWorkspaceConnections),
            })) ?? [],
          servers: mcpServers,
        },
  };
};

const PromptlyApiKeysContent = ({
  apiKeys,
}: {
  apiKeys: Route.ComponentProps['loaderData']['apiKeys'];
}) => {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const hasApiKeys = apiKeys.length > 0;

  return (
    <>
      {hasApiKeys ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-foreground">
              Promptly API Keys
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => setCreateDialogOpen(true)}
            >
              <IconKey className="size-4" />
              Add API Key
            </Button>
          </div>
          <ApiKeysTable apiKeys={apiKeys} />
        </div>
      ) : (
        <div className="flex min-h-[60vh] items-center justify-center">
          <ApiKeysEmptyState onAddKey={() => setCreateDialogOpen(true)} />
        </div>
      )}
      <CreateApiKeyDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </>
  );
};

const LlmApiKeysContent = ({
  llmApiKeys,
  createDialogOpen,
  onCreateDialogOpenChange,
}: {
  llmApiKeys: Route.ComponentProps['loaderData']['llmApiKeys'];
  createDialogOpen: boolean;
  onCreateDialogOpenChange: (open: boolean) => void;
}) => {
  const hasKeys = llmApiKeys.length > 0;

  return hasKeys ? (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-foreground">LLM API Keys</div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => onCreateDialogOpenChange(true)}
        >
          <IconKey className="size-4" />
          Add LLM API Key
        </Button>
      </div>
      <LlmApiKeysTable llmApiKeys={llmApiKeys} />
      <CreateLlmApiKeyDialog
        open={createDialogOpen}
        onOpenChange={onCreateDialogOpenChange}
      />
    </div>
  ) : (
    <div className="flex min-h-[60vh] items-center justify-center">
      <LlmApiKeysEmptyState onAddKey={() => onCreateDialogOpenChange(true)} />
      <CreateLlmApiKeyDialog
        open={createDialogOpen}
        onOpenChange={onCreateDialogOpenChange}
      />
    </div>
  );
};

const Settings = ({ loaderData }: Route.ComponentProps) => {
  const { apiKeys, llmApiKeys, canManageApiKeys, canManageLlmApiKeys } =
    loaderData;
  const { subscription } = useSubscription();
  const [searchParams, setSearchParams] = useSearchParams();

  const hasBillingTab =
    subscription != null &&
    (subscription.status === 'trialing' ||
      subscription.status === 'active' ||
      subscription.status === 'past_due');

  const tabParam = searchParams.get('tab');
  const defaultTab = canManageApiKeys ? 'promptly-api-keys' : 'mcp';
  const activeTab = tabParam ?? defaultTab;

  // Auto-open create dialog when redirected from no-keys modal
  const [createLlmDialogOpen, setCreateLlmDialogOpen] = useState(
    tabParam === 'llm-api-keys' && searchParams.get('open') === 'create',
  );

  const handleTabChange = (value: string) => {
    setSearchParams(
      (prev) => {
        if (value === defaultTab) {
          prev.delete('tab');
        } else {
          prev.set('tab', value);
        }
        prev.delete('open');
        return prev;
      },
      { replace: true },
    );
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2 bg-muted/40 dark:bg-background">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="px-4 lg:px-6">
            {/* Header */}
            <div className="flex items-start justify-between mb-6">
              <div>
                <h1 className="text-2xl font-semibold text-foreground">
                  Settings
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                  Manage your Promptly account
                </p>
              </div>
            </div>

            {/* Content */}
            <Tabs value={activeTab} onValueChange={handleTabChange}>
              <TabsList className="h-auto max-w-full flex-wrap justify-start gap-1">
                <TabsTrigger value="promptly-api-keys">
                  Promptly API Keys
                </TabsTrigger>
                <TabsTrigger value="llm-api-keys">LLM API Keys</TabsTrigger>
                <TabsTrigger value="mcp">MCP connections</TabsTrigger>
                {hasBillingTab && (
                  <TabsTrigger value="billing">Billing</TabsTrigger>
                )}
              </TabsList>
              <TabsContent value="promptly-api-keys" className="mt-6">
                {canManageApiKeys ? (
                  <PromptlyApiKeysContent apiKeys={apiKeys} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Only the workspace owner can manage Promptly API keys.
                  </p>
                )}
              </TabsContent>
              <TabsContent value="llm-api-keys" className="mt-6">
                {canManageLlmApiKeys ? (
                  <LlmApiKeysContent
                    llmApiKeys={llmApiKeys}
                    createDialogOpen={createLlmDialogOpen}
                    onCreateDialogOpenChange={setCreateLlmDialogOpen}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Only workspace owners and admins can manage LLM API keys.
                  </p>
                )}
              </TabsContent>
              <TabsContent value="mcp" className="mt-6">
                {loaderData.mcp ? (
                  <McpSettings
                    {...loaderData.mcp}
                    setupHref="/settings/mcp/clients"
                    notice={
                      searchParams.get('notice') === 'revoked'
                        ? 'Connection revoked.'
                        : undefined
                    }
                  />
                ) : (
                  <p role="alert" className="text-sm text-muted-foreground">
                    MCP requires a single workspace. Contact support to check
                    your workspace memberships.
                  </p>
                )}
              </TabsContent>
              {hasBillingTab && (
                <TabsContent value="billing" className="mt-6">
                  <BillingSection />
                </TabsContent>
              )}
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
