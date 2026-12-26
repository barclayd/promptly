import * as React from 'react';

const MOBILE_BREAKPOINT = 768;

export function useIsMobile(breakpoint = MOBILE_BREAKPOINT) {
  const desktop = React.useMemo(
    () =>
      typeof window === 'undefined'
        ? null
        : window.matchMedia(`(min-width: ${breakpoint}px)`),
    [breakpoint],
  );
  const subscribe = React.useCallback(
    (notify: () => void) => {
      desktop?.addEventListener('change', notify);
      return () => desktop?.removeEventListener('change', notify);
    },
    [desktop],
  );
  return React.useSyncExternalStore(
    subscribe,
    () => desktop?.matches === false,
    () => false,
  );
}
