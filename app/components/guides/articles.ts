import type { ReactNode } from 'react';
import type { GuidePath } from '~/lib/marketing';
import { decisionGuide, migrationGuide } from './getting-started';
import { oldPrompt, rollbackPrompt, updatePrompts } from './runtime';
import { claudeCode, teamEditing, versionControl } from './team';

export type Guide = {
  title: string;
  description: string;
  answer: string;
  showSdkExample?: boolean;
  sections: { id: string; title: string; body: ReactNode }[];
  screenshot: {
    after: string;
    src: string;
    width: number;
    height: number;
    alt: string;
    caption: string;
  };
  related: GuidePath[];
};

const comparison = {
  src: '/guides/delivery-compare.webp',
  width: 1424,
  height: 1504,
  alt: 'Promptly highlights the new request for an order number in the draft alongside live version 1.0.0.',
};

export const guides: Record<GuidePath, Guide> = {
  '/guides/update-prompts-without-redeploying': {
    title: 'How to update AI prompts without redeploying your app',
    description:
      'Edit a live support assistant’s instructions, test the draft on two tickets and verify that the next app request picks up the new version.',
    answer:
      'If your app fetches the latest published prompt at runtime, you can change the wording without a deploy. Test a draft, publish it under the same prompt ID and check the version your app receives on its next fresh request.',
    showSdkExample: true,
    sections: updatePrompts,
    screenshot: {
      after: 'test-the-reply',
      ...comparison,
      caption:
        'Only the system instruction has changed. The draft and the live version still receive the same ticket.',
    },
    related: [
      '/guides/move-prompts-out-of-code',
      '/guides/app-using-old-prompt',
      '/guides/roll-back-production-prompt',
    ],
  },
  '/guides/move-prompts-out-of-code': {
    title: 'How to move prompts out of code',
    description:
      'Move one hardcoded prompt into Promptly, fetch it with the TypeScript SDK and check a change before rolling it out.',
    answer:
      'Start with one hardcoded prompt. Publish its current wording in Promptly and replace the string on your server with a call to the TypeScript SDK. Check that the app sends the same messages before you change the wording.',
    showSdkExample: true,
    sections: migrationGuide,
    screenshot: {
      after: 'baseline',
      src: '/guides/delivery-variables.webp',
      width: 948,
      height: 960,
      alt: 'The Schema Builder shows a field named ticket with type String.',
      caption:
        'Use the same field name in the schema, the user message and the code that supplies the ticket.',
    },
    related: [
      '/guides/update-prompts-without-redeploying',
      '/guides/version-control-ai-prompts',
    ],
  },
  '/guides/non-developers-edit-prompts': {
    title: 'How to let non-developers edit production prompts',
    description:
      'Give a support teammate a draft, three test tickets and a clear handover to the person responsible for publishing.',
    answer:
      'Give your teammate a shared draft and agree which instructions they can change. Keep the inputs and output format stable, test real support scenarios with fictional data and name the person who will review and publish the change.',
    sections: teamEditing,
    screenshot: {
      after: 'edit-the-instructions',
      src: '/guides/delivery-editor.webp',
      width: 1454,
      height: 1708,
      alt: 'Delivery reply is saved as a draft. The edited system prompt sits above the unchanged user prompt.',
      caption:
        'Saved means the team can review the new wording. The app still receives the published version.',
    },
    related: [
      '/guides/version-control-ai-prompts',
      '/guides/update-prompts-without-redeploying',
      '/guides/claude-code-mcp-prompts',
    ],
  },
  '/guides/version-control-ai-prompts': {
    title: 'How to version control AI prompts',
    description:
      'Follow a prompt from 1.0.0 to a breaking change. Track what changed, test compatibility and trace a customer reply to its release.',
    answer:
      'Give each prompt a stable ID and each release a version number. Record the instructions, inputs, model settings and expected output together. Log the version your app actually used so you can investigate a reply later.',
    showSdkExample: true,
    sections: versionControl,
    screenshot: {
      after: 'number-the-releases',
      src: '/guides/delivery-publish.webp',
      width: 896,
      height: 732,
      alt: 'Publish version suggests a minor change to 1.1.0 for the edited instructions.',
      caption:
        'The suggested number reflects a content edit. Check whether the new reply still fits the app before accepting it.',
    },
    related: [
      '/guides/prompt-cms-vs-git',
      '/guides/roll-back-production-prompt',
      '/guides/app-using-old-prompt',
    ],
  },
  '/guides/app-using-old-prompt': {
    title: 'Why is my AI app still using the old prompt?',
    description:
      'Trace an unexpected reply to an unpublished draft, a version pin, a cache or a change in the final messages sent to the model.',
    answer:
      'Compare the latest published version with the one your app sends to the model. If they differ, check the prompt ID, version pin and caches. If they match, inspect the final instructions and conversation history.',
    showSdkExample: true,
    sections: oldPrompt,
    screenshot: {
      after: 'check-the-publication',
      src: '/guides/delivery-versions.webp',
      width: 948,
      height: 1108,
      alt: 'The test panel lists 1.1.0 as the latest published version and 1.0.0 as an earlier release.',
      caption:
        'Compare the version marked latest here with the number recorded by the request that produced the unexpected reply.',
    },
    related: [
      '/guides/update-prompts-without-redeploying',
      '/guides/version-control-ai-prompts',
      '/guides/roll-back-production-prompt',
    ],
  },
  '/guides/roll-back-production-prompt': {
    title: 'How to roll back a production prompt safely',
    description:
      'Recover from a bad prompt release by pinning one app or restoring a shared draft. Verify the fix before resuming customer replies.',
    answer:
      'Pause affected sends and find the last version that works with the current app. Pin just the affected service to that version, or restore the earlier instructions as a draft and publish a new release for everyone following the latest version.',
    sections: rollbackPrompt,
    screenshot: {
      after: 'restore-shared-draft',
      src: '/guides/delivery-restore.webp',
      width: 1396,
      height: 452,
      alt: 'An Activity entry shows the system message before and after an edit, with an option to restore either state as a draft.',
      caption:
        'Choose the side with the working instructions. Restoring changes the shared draft, so check it before you publish.',
    },
    related: [
      '/guides/app-using-old-prompt',
      '/guides/version-control-ai-prompts',
    ],
  },
  '/guides/claude-code-mcp-prompts': {
    title: 'How to manage prompts with Claude Code and MCP',
    description:
      'Connect Claude Code to Promptly, limit its permissions and preview a draft alongside the code that calls it.',
    answer:
      'Add Promptly’s MCP server to Claude Code and sign in with permission to edit drafts. Ask Claude to check the prompt against the calling code and preview a change. You can keep publishing and paid model tests under human control.',
    sections: claudeCode,
    screenshot: {
      after: 'choose-access',
      src: '/guides/mcp-setup.webp',
      width: 1856,
      height: 960,
      alt: 'Promptly MCP settings list Claude Code among the supported assistants and explain how to change permissions.',
      caption:
        'Open Claude Code for connection instructions. Reconnect after changing access so the assistant receives the updated permissions.',
    },
    related: [
      '/guides/non-developers-edit-prompts',
      '/guides/move-prompts-out-of-code',
      '/guides/version-control-ai-prompts',
    ],
  },
  '/guides/prompt-cms-vs-git': {
    title: 'Prompt CMS vs Git',
    description:
      'Compare Git, shared libraries, registries and a prompt CMS by following a support reply from edit to release.',
    answer:
      'Git works well when prompts and code ship together. A prompt CMS helps when teammates need to test and publish wording changes independently. You can use both by keeping the integration in Git and the editable instructions in the CMS.',
    sections: decisionGuide,
    screenshot: {
      after: 'cms',
      ...comparison,
      caption:
        'Ask a teammate to review the two versions against the same customer message. Which workflow makes that review easiest?',
    },
    related: [
      '/guides/move-prompts-out-of-code',
      '/guides/non-developers-edit-prompts',
      '/guides/version-control-ai-prompts',
    ],
  },
};
