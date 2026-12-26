import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const localDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const LastUpdatedDate = ({ timestamp }: { timestamp: number }) => {
  const iso = new Date(timestamp).toISOString();
  // Keep UTC text identical during streaming and hydration. Only the browser
  // knows the reader's locale and time zone.
  const formatted = useSyncExternalStore(
    subscribe,
    () => localDate.format(timestamp),
    () => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`,
  );
  return <time dateTime={iso}>{formatted}</time>;
};
