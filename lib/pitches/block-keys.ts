/** Client-only keys so drag, focus, and undo stay attached to a block when its index changes. */

export function mintBlockKey(mint: () => string = defaultMint): string {
  return mint();
}

function defaultMint(): string {
  return `b-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`;
}

export function ensureBlockKeys(existing: readonly string[] | undefined, count: number, mint: () => string = defaultMint): string[] {
  const keys = (existing ?? []).slice(0, Math.max(0, count));
  while (keys.length < count) keys.push(mint());
  return keys;
}

export function insertBlockKey(keys: readonly string[], index: number, key: string): string[] {
  const next = keys.slice();
  const at = Math.max(0, Math.min(index, next.length));
  next.splice(at, 0, key);
  return next;
}

export function removeBlockKey(keys: readonly string[], index: number): string[] {
  if (index < 0 || index >= keys.length) return keys.slice();
  return keys.filter((_, cursor) => cursor !== index);
}

export function moveBlockKey(keys: readonly string[], from: number, to: number): string[] {
  if (from === to || from < 0 || to < 0 || from >= keys.length || to >= keys.length) return keys.slice();
  const next = keys.slice();
  const [key] = next.splice(from, 1);
  next.splice(to, 0, key!);
  return next;
}
