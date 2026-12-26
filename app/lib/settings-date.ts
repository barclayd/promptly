// WebKit and the server can disagree on abbreviated month names during hydration.
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

export const formatSettingsDate = (timestamp: number) => {
  const date = new Date(timestamp);
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
};
