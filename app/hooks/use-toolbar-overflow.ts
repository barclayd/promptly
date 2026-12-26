import { useCallback, useMemo, useState } from 'react';

const ICON_BUTTON_WIDTH = 28;
const DROPDOWN_TRIGGER_WIDTH = 54;
const SEPARATOR_WIDTH = 9;
const ITEM_GAP = 2;
const ADD_PROMPT_FULL_WIDTH = 120;
const ADD_VARIABLE_FULL_WIDTH = 120;

type ToolbarItemDef = {
  id: string;
  groupId: string;
  overflowPriority: number;
  estimatedWidth: number;
};

// Adjacent groups have a separator with a gap on each side.
const measure = (items: ToolbarItemDef[], compact = false) => {
  let width = 0;
  for (const [index, item] of items.entries()) {
    if (index > 0) {
      width += ITEM_GAP;
      if (!compact && items[index - 1].groupId !== item.groupId)
        width += SEPARATOR_WIDTH + ITEM_GAP;
    }
    width += compact ? ICON_BUTTON_WIDTH : item.estimatedWidth;
  }
  return width;
};

const insert = {
  id: 'insert-merged',
  groupId: 'insert',
  estimatedWidth: ICON_BUTTON_WIDTH,
  overflowPriority: Infinity,
};
const more = {
  id: 'more',
  groupId: 'more',
  estimatedWidth: ICON_BUTTON_WIDTH,
  overflowPriority: Infinity,
};

export const useToolbarOverflow = (items: ToolbarItemDef[]) => {
  const [width, setWidth] = useState(Infinity);
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const measureWidth = () => setWidth(el.clientWidth);
    const observer = new ResizeObserver(measureWidth);
    observer.observe(el);
    measureWidth();
    return () => observer.disconnect();
  }, []);

  return useMemo(() => {
    // Keep the insert picker and tools that open popovers reachable. Only
    // standalone formatting commands can move into the overflow menu.
    const insertMerged = measure(items) > width;
    const tools = items.filter((item) => item.groupId !== 'insert');
    const pinned = tools.filter(
      (item) => !Number.isFinite(item.overflowPriority),
    );
    const compact = measure([...pinned, insert, more]) > width;
    const overflowIds = new Set<string>();
    if (insertMerged) {
      const candidates = tools
        .filter((item) => Number.isFinite(item.overflowPriority))
        .sort((a, b) => a.overflowPriority - b.overflowPriority);
      for (const candidate of candidates) {
        const displayed = tools.filter((item) => !overflowIds.has(item.id));
        displayed.push(insert);
        if (overflowIds.size) displayed.push(more);
        if (measure(displayed, compact) <= width) break;
        overflowIds.add(candidate.id);
      }
    }
    return { ref, overflowIds, compact, insertMerged };
  }, [items, width, ref]);
};

export {
  ADD_PROMPT_FULL_WIDTH,
  ADD_VARIABLE_FULL_WIDTH,
  DROPDOWN_TRIGGER_WIDTH,
  ICON_BUTTON_WIDTH,
};
