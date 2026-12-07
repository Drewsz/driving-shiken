// Persistent storage ("保存データの保護"): asks the browser not to evict our IndexedDB when space runs low.
// Browser only, feature-detected. iOS may still clear a web app's data; exporting is the real backup.

export function persistSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.storage?.persist === 'function';
}

/** Whether storage is already persistent; null when the browser cannot tell. */
export async function isPersisted(): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || typeof navigator.storage?.persisted !== 'function') return null;
  try {
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

/**
 * Ask for persistent storage. Call it from a user gesture (a tap): some browsers only grant or prompt then.
 * Resolves to the outcome, or null when unsupported.
 */
export function requestPersist(): Promise<boolean | null> {
  if (!persistSupported()) return Promise.resolve(null);
  return navigator.storage.persist().catch(() => null);
}
