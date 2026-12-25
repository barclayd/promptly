export const welcomeSystem =
  'You write friendly welcome emails for new customers.';

// Shared by the hero, editor walkthrough and TypeScript tab.
export const welcomeExample = `import { createPromptlyClient } from '@promptlycms/prompts';
import { generateText } from 'ai';

const client = createPromptlyClient();
const welcome = await client.getPrompt('welcome-email');

const { text } = await generateText({
  model: welcome.model,
  system: welcome.systemMessage,
  prompt: welcome.userMessage({
    company_name: 'Acme Inc',
    user_name: 'Sarah',
    plan_type: 'Pro',
  }),
});`;
