const DB_NAME = "fan-chant-draft";
const STORE = "takes";
const KEY = "current";

export type ChantDraft = {
  blob: Blob;
  fanName: string;
  email: string;
  title: string;
  marketing: boolean;
  agreed: boolean;
  submissionId: string;
  savedAt: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveChantDraft(draft: ChantDraft): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(draft, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* a private browser can still keep the take in memory */
  }
}

export async function readChantDraft(): Promise<ChantDraft | null> {
  try {
    const db = await openDb();
    const draft = await new Promise<ChantDraft | null>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(KEY);
      request.onsuccess = () => {
        const value = request.result as ChantDraft | undefined;
        resolve(value?.blob ? value : null);
      };
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (!draft) return null;
    if (Date.now() - draft.savedAt > 7 * 24 * 60 * 60 * 1000) {
      await clearChantDraft();
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export async function clearChantDraft(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* nothing to clear */
  }
}
