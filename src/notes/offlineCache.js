// A copy of the signed-in user's notes in this browser (IndexedDB), so the app opens and keeps
// your edits while offline. Unsaved changes are synced to Supabase when the connection returns.
// The copy is removed on sign-out.

const DB = 'memora-offline';
const STORE = 'snapshots';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** { notes, folders, dirty: string[], savedAt } or null */
export async function readSnapshot(userId) {
  if (!userId) return null;
  try {
    return (await run('readonly', (s) => s.get(userId))) || null;
  } catch {
    return null;
  }
}

export async function writeSnapshot(userId, snapshot) {
  if (!userId) return;
  try {
    await run('readwrite', (s) => s.put({ ...snapshot, savedAt: Date.now() }, userId));
  } catch {
    // Private browsing or a full disk: the app still works online.
  }
}

export async function clearSnapshot(userId) {
  try {
    if (userId) await run('readwrite', (s) => s.delete(userId));
    else await run('readwrite', (s) => s.clear());
  } catch {
    // nothing to clear
  }
}
