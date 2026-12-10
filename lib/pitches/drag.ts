/** Where a dragged item lands. `gap` is the slot before that index, or `count` to insert after the last item. */

export function insertionIndex(from: number, gap: number): number {
  if (from < 0 || gap < 0) return from;
  return from < gap ? gap - 1 : gap;
}

/** Pixels to scroll when the pointer is inside the edge band of a container. */

export function scrollDelta(pointer: number, start: number, end: number, edge = 48, step = 16): number {
  if (end - start <= edge * 2) return 0;
  if (pointer < start + edge) return -step;
  if (pointer > end - edge) return step;
  return 0;
}
