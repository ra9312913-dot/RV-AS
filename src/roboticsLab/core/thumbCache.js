// Shared offscreen thumbnail cache with lightweight IndexedDB persistence so 3D snapshots only render once.
export const SHARED_THUMBS = new Map();

const DB_NAME = 'slate-robotics-thumbs-v1';
const STORE_NAME = 'thumbs';
let hydratePromise = null;
let dbPromise = null;

function openThumbDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export function hydrateThumbCache() {
  if (hydratePromise) return hydratePromise;
  hydratePromise = openThumbDb().then((db) => {
    if (!db) return SHARED_THUMBS;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (cur) {
            if (typeof cur.key === 'string' && typeof cur.value === 'string' && !SHARED_THUMBS.has(cur.key)) {
              SHARED_THUMBS.set(cur.key, cur.value);
            }
            cur.continue();
          } else {
            resolve(SHARED_THUMBS);
          }
        };
        req.onerror = () => resolve(SHARED_THUMBS);
      } catch {
        resolve(SHARED_THUMBS);
      }
    });
  });
  return hydratePromise;
}

export function setCachedThumb(key, url) {
  if (!key || !url) return;
  SHARED_THUMBS.set(key, url);
  openThumbDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(url, key);
    } catch {
      // Ignore quota/private-mode errors
    }
  });
}

export function encodeCanvasThumb(canvas) {
  try {
    const webp = canvas.toDataURL('image/webp', 0.82);
    if (webp && webp.startsWith('data:image/webp')) return webp;
  } catch {
    // Fallback to PNG
  }
  return canvas.toDataURL('image/png');
}
