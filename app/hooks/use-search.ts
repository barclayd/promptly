import { useEffect, useState } from 'react';

export const useSearch = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
        event.preventDefault();
        if (!event.repeat) setOpen((previous) => !previous);
      }
    };
    const close = () => setOpen(false);
    document.addEventListener('keydown', toggle);
    window.addEventListener('popstate', close);
    return () => {
      document.removeEventListener('keydown', toggle);
      window.removeEventListener('popstate', close);
    };
  }, []);

  return { open, setOpen };
};
