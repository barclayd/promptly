# Promptly

[Promptly](https://promptlycms.com/) is the prompt CMS for teams building with AI. Writers and product managers can test a new instruction in a shared draft while the app keeps using the published version. Developers connect the app once using the [TypeScript SDK](https://docs.promptlycms.com/getting-started/quick-start/) or REST API.

## Try a prompt change

A delivery assistant apologises when a parcel is late. Support wants it to ask for an order number too. [Compare the replies](https://promptlycms.com/#example) or [run the local example](https://github.com/barclayd/promptly-package/tree/main/docs/examples) with the SDK and a simulated API. The example checks which instruction the app receives after a draft, after publication and with a version pinned.

To use a real workspace, publish a prompt with `${ticket}` as its user message. [Install the SDK](https://docs.promptlycms.com/getting-started/installation/) in your server project. Set `PROMPTLY_API_KEY` and `DELIVERY_PROMPT_ID` in the server environment.

```ts
import { createPromptlyClient } from '@promptlycms/prompts';

const id = process.env.DELIVERY_PROMPT_ID;
if (!id) throw new Error('Missing delivery prompt ID');
const client = createPromptlyClient();
const prompt = await client.getPrompt(id);
const ticket = 'My delivery was due yesterday. What should I do?';
const messages = [
  { role: 'system', content: prompt.systemMessage },
  { role: 'user', content: prompt.userMessage({ ticket }) },
];
```

Send these messages to your model. Edit the instructions and repeat the fetch. A draft leaves the response unchanged. The next uncached fetch for the latest version picks up the change after publication.

- [Browse all prompt management guides](https://promptlycms.com/guides)
- [Move prompts out of code](https://promptlycms.com/guides/move-prompts-out-of-code)
- [Compare a prompt CMS with Git](https://promptlycms.com/guides/prompt-cms-vs-git)
- [Connect an AI agent over MCP](https://docs.promptlycms.com/mcp/connect/)

## Develop the app

This repository contains the React Router app, Cloudflare Worker and static marketing site. The [SDK and documentation](https://github.com/barclayd/promptly-package) have their own repository.

Install [Bun](https://bun.sh/) and configure local bindings as described in [deployment](docs/deployment.md). Keep credentials outside git.

```sh
bun install --frozen-lockfile
bun run db:migrate:local
bun run dev
```

Open [localhost:5173](http://localhost:5173). With the dev server running, run `bun run lint`, `bun run typecheck` and `bun run test:e2e`. See [deployment](docs/deployment.md) for the production build, static export and checks, and [search measurement](docs/seo.md) for the release checklist.
