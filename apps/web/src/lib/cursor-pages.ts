// A cursor replays the same signed snapshot. Retaining the row IDs lets a
// virtual list keep its measurements without retaining content or sources.
export interface CursorPageSlot<T> {
  cursor: string;
  ids: string[];
  items: T[] | null;
}

export interface EvictedRow {
  id: string;
  evictedCursor: string;
}

export function pageSlot<T extends { id: string }>(
  cursor: string,
  items: T[]
): CursorPageSlot<T> {
  return { cursor, ids: items.map((item) => item.id), items };
}

export function mapPageRows<T, U>(
  pages: readonly CursorPageSlot<T>[],
  map: (item: T) => U
): (U | EvictedRow)[] {
  return pages.flatMap<U | EvictedRow>((page) =>
    page.items
      ? page.items.map(map)
      : page.ids.map((id) => ({ id, evictedCursor: page.cursor }))
  );
}

// Drop the most distant payload first. A very tall viewport may require
// more than the usual budget, so never evict a row that is still mounted.
export function limitPages<T>(
  pages: CursorPageSlot<T>[],
  budget: number,
  visible: ReadonlySet<string>,
  focus: number
): CursorPageSlot<T>[] {
  const resident: number[] = [];
  pages.forEach((page, index) => {
    if (page.items) resident.push(index);
  });
  if (resident.length <= budget) return pages;

  const victims = resident
    .filter((index) => !pages[index]!.ids.some((id) => visible.has(id)))
    .sort((a, b) => Math.abs(b - focus) - Math.abs(a - focus))
    .slice(0, resident.length - budget);
  if (!victims.length) return pages;
  const result = pages.slice();
  for (const index of victims)
    result[index] = { ...pages[index]!, items: null };
  return result;
}

// A reply can shift only part of a page into history. Replaying its cursor
// returns a full page, so restore only the saved suffix, in chronological order.
export function restoreSlot<T extends { id: string }>(
  slot: CursorPageSlot<T>,
  items: T[]
): CursorPageSlot<T> {
  const restored = items.slice(-slot.ids.length);
  if (!slot.ids.every((id, i) => restored[i]?.id === id)) {
    throw new Error("History page no longer matches its cursor");
  }
  return { ...slot, items: restored };
}
