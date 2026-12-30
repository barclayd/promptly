// Freeze research inputs separately from the app's operational model catalogue.
const rate = (
  id: string,
  displayName: string,
  inputPrice: number,
  outputPrice: number,
) => ({ id, displayName, inputPrice, outputPrice });

const unchanged = [
  rate('gpt-5.4-mini', 'GPT-5.4 Mini', 0.75, 4.5),
  rate('gpt-5.4', 'GPT-5.4', 2.5, 15),
  rate('claude-haiku-4.5', 'Claude Haiku 4.5', 1, 5),
  rate('claude-sonnet-4.6', 'Claude Sonnet 4.6', 3, 15),
];

const flashLite = rate(
  'gemini-3.5-flash-lite',
  'Gemini 3.5 Flash-Lite',
  0.3,
  2.5,
);
const flash = rate('gemini-3.8-flash', 'Gemini 3.8 Flash', 0.75, 3.75);

export const aprilRates = [
  ...unchanged,
  rate('gemini-2.5-flash', 'Gemini 2.5 Flash', 0.3, 2.5),
  rate('gemini-2.5-pro', 'Gemini 2.5 Pro', 1.25, 10),
];
export const decemberRates = [...unchanged, flashLite, flash];
// Only the announced Flash price changes. Hold the other five rates fixed.
export const januaryRates = [
  ...unchanged,
  flashLite,
  { ...flash, inputPrice: 1.5, outputPrice: 7.5 },
];

export const rateSources = {
  mini: 'https://developers.openai.com/api/docs/models/gpt-5.4-mini',
  gpt: 'https://developers.openai.com/api/docs/models/gpt-5.4',
  claude: 'https://platform.claude.com/docs/en/about-claude/pricing',
  gemini: 'https://aistudio.google.com/docs/pricing#gemini-3.8-flash',
  flashLite: 'https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite',
  routing:
    'https://aistudio.google.com/docs/deprecations#gemini-2.5-pro-models',
};
