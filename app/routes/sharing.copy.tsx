import { IconFilePlus } from '@tabler/icons-react';
import { nanoid } from 'nanoid';
import { Form, redirect, useNavigation } from 'react-router';
import { HighlightedPromptText } from '~/components/highlighted-prompt-text';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { cloudflareContext, orgContext, userContext } from '~/context';
import { createPrompt } from '~/lib/authoring/mutations.server';
import { deliverAuthoringEvents } from '~/lib/authoring/outbox.server';
import { AuthoringError } from '~/lib/authoring/types';
import { exampleFrom } from '~/lib/collections.server';
import { readSharingForm } from '~/lib/sharing.server';
import type { Route } from './+types/sharing.copy';

export const meta = () => [{ title: 'Copy to workspace | Promptly' }];
export const loader = async ({ context, params }: Route.LoaderArgs) => {
  const org = context.get(orgContext);
  const item = await exampleFrom(
    context.get(cloudflareContext).env.promptly,
    params.id,
    params.item,
  );
  return {
    ...item,
    workspace: org.organizationName,
    organizationId: org.organizationId,
    requestKey: nanoid(),
  };
};
export const action = async ({
  request,
  context,
  params,
}: Route.ActionArgs) => {
  const { env, ctx } = context.get(cloudflareContext);
  const { organizationId } = context.get(orgContext);
  const form = await readSharingForm(request);
  if (form.get('organizationId') !== organizationId)
    return {
      error: 'Your workspace changed. Review the destination and try again.',
    };
  const { example } = await exampleFrom(env.promptly, params.id, params.item);
  const name = String(form.get('name') ?? '').trim();
  const requestKey = String(form.get('requestKey') ?? '');
  if (name.length < 2 || name.length > 80 || !requestKey)
    return { error: 'Use a name between 2 and 80 characters.' };
  try {
    const result = await createPrompt(
      env.promptly,
      {
        source: 'browser',
        userId: context.get(userContext).id,
        organizationId,
      },
      {
        requestKey,
        definition: { name, userMessage: example.body },
      },
    );
    ctx.waitUntil(deliverAuthoringEvents(env, { changeId: result.changeId }));
    return redirect(`/prompts/${result.id}`);
  } catch (error) {
    if (error instanceof AuthoringError) return { error: error.message };
    throw error;
  }
};

export default ({ loaderData, actionData }: Route.ComponentProps) => {
  const navigation = useNavigation();
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">
        Copy to workspace
      </h1>
      <p className="mt-2 wrap-anywhere text-sm leading-6 text-muted-foreground">
        Create a private draft in{' '}
        <strong className="text-foreground">{loaderData.workspace}</strong>.
        Review its instructions before running or publishing it.
      </p>
      <Form method="post" className="mt-7 grid gap-6">
        <input
          type="hidden"
          name="organizationId"
          value={loaderData.organizationId}
        />
        <input type="hidden" name="requestKey" value={loaderData.requestKey} />
        <label htmlFor="copy-name" className="grid gap-2 text-sm font-medium">
          Prompt name
          <Input
            id="copy-name"
            name="name"
            defaultValue={loaderData.example.name}
            required
            minLength={2}
            maxLength={80}
          />
        </label>
        <div className="overflow-hidden rounded-lg border bg-card">
          <h2 className="border-b p-4 text-sm font-medium">User prompt</h2>
          <p className="wrap-anywhere p-4 text-sm leading-7">
            <HighlightedPromptText text={loaderData.example.body} />
          </p>
        </div>
        {actionData?.error && (
          <p role="alert" className="text-sm text-destructive">
            {actionData.error}
          </p>
        )}
        <div className="flex items-center justify-end gap-3">
          <Button asChild variant="outline">
            <a href={`/collections/${loaderData.id}`}>Cancel</a>
          </Button>
          <Button disabled={navigation.state !== 'idle'}>
            <IconFilePlus />
            Create draft
          </Button>
        </div>
      </Form>
    </main>
  );
};
