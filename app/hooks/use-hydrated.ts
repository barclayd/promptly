import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

// Early edits to server-rendered forms can be overwritten by the first
// client render. Let React attach its input handlers before enabling them.
export const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
