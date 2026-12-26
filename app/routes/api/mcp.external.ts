import { cloudflareContext } from '~/context';
import type { Route } from './+types/mcp.external';

export const action = async ({
  request,
  context,
  params,
}: Route.ActionArgs) => {
  const { handleExternalMcpBridge } = await import('~/lib/mcp/external.server');
  return handleExternalMcpBridge(
    request,
    context.get(cloudflareContext).env,
    params.serverId,
  );
};

export const loader = () =>
  Response.json(
    { error: 'method_not_allowed' },
    {
      status: 405,
      headers: { Allow: 'POST', 'Cache-Control': 'no-store' },
    },
  );
