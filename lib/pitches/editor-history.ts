export const EDITOR_HISTORY_LIMIT = 50;

export function pushEditorHistory<T>(past: readonly T[], entry: T, limit = EDITOR_HISTORY_LIMIT): T[] {
  const next = [...past, entry];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export function undoEditorHistory<T>(
  past: readonly T[],
  future: readonly T[],
  current: T
): { past: T[]; future: T[]; current: T } | null {
  if (past.length === 0) return null;
  const previous = past[past.length - 1]!;
  return {
    past: past.slice(0, -1),
    future: [...future, current],
    current: previous,
  };
}

export function redoEditorHistory<T>(
  past: readonly T[],
  future: readonly T[],
  current: T
): { past: T[]; future: T[]; current: T } | null {
  if (future.length === 0) return null;
  const next = future[future.length - 1]!;
  return {
    past: [...past, current],
    future: future.slice(0, -1),
    current: next,
  };
}
