export const getStorageQuota = async (): Promise<{ used: number, quota: number, percent: number }> => {
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      const used = estimate.usage || 0;
      const quota = estimate.quota || 1; // Avoid division by zero
      return {
        used,
        quota,
        percent: (used / quota) * 100
      };
    } catch (error) {
        console.warn("Could not estimate storage quota:", error);
    }
  }
  // Fallback for browsers that don't support the StorageManager API
  return { used: 0, quota: 0, percent: 0 };
};

class PersistentCache {
    private memoryCache = new Map<string, Blob>();
    private dbName = 'VoxStudioCacheDB';
    private dbVersion = 1;
    private db: IDBDatabase | null = null;

    constructor() {
        this.openDB().catch(console.error);
    }

    private openDB(): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            if (this.db) return resolve(this.db);
            
            const request = indexedDB.open(this.dbName, this.dbVersion);
            request.onerror = () => reject("Failed to open IndexedDB");
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains('audioCache')) {
                    const store = db.createObjectStore('audioCache', { keyPath: 'hash' });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                }
            };
        });
    }

    async get(hash: string): Promise<Blob | null> {
        if (this.memoryCache.has(hash)) {
            return this.memoryCache.get(hash)!;
        }
        
        const db = await this.openDB();
        return new Promise((resolve) => {
            const tx = db.transaction('audioCache', 'readonly');
            const req = tx.objectStore('audioCache').get(hash);
            req.onsuccess = () => {
                if (req.result) {
                    this.memoryCache.set(hash, req.result.blob);
                    resolve(req.result.blob);
                } else {
                    resolve(null);
                }
            };
            req.onerror = () => resolve(null);
        });
    }

    async set(hash: string, blob: Blob): Promise<void> {
        this.memoryCache.set(hash, blob);
        try {
            const db = await this.openDB();
            const tx = db.transaction('audioCache', 'readwrite');
            
            tx.objectStore('audioCache').put({ hash, blob, timestamp: Date.now() });

            await new Promise<void>((resolve, reject) => {
                tx.oncomplete = () => {
                    this.pruneOldEntries().then(resolve);
                };
                tx.onerror = (event) => {
                    const error = (event.target as IDBRequest)?.error;
                    console.error("IndexedDB transaction error:", error);
                    if (error?.name === 'QuotaExceededError') {
                        console.warn('IndexedDB quota exceeded. Item is cached in memory only.');
                        // Resolve successfully, as the item is in the memory cache.
                        resolve();
                    } else {
                        reject(error);
                    }
                };
            });
        } catch (error: any) {
            if (error.name === 'QuotaExceededError') {
                console.warn('Storage quota exceeded, item cached in memory only.');
            } else {
                console.error('Failed to access IndexedDB for writing:', error);
            }
        }
    }

    async delete(hash: string): Promise<void> {
        this.memoryCache.delete(hash);
        try {
            const db = await this.openDB();
            await new Promise<void>((resolve, reject) => {
                const tx = db.transaction('audioCache', 'readwrite');
                tx.objectStore('audioCache').delete(hash);
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
            });
        } catch (error) {
            console.error('Failed to delete entry from IndexedDB:', error);
        }
    }

    private async pruneOldEntries(): Promise<void> {
        const MAX_CACHE_SIZE = 200; // Keep last 200 entries
        const db = await this.openDB();
        const tx = db.transaction('audioCache', 'readwrite');
        const store = tx.objectStore('audioCache');
        const index = store.index('timestamp');
        
        const count = await new Promise<number>(res => {
            const r = store.count();
            r.onsuccess = () => res(r.result);
            r.onerror = () => res(0);
        });

        if (count > MAX_CACHE_SIZE) {
            let cursor = await new Promise<IDBCursorWithValue | null>(res => {
                const r = index.openCursor(null, 'next');
                r.onsuccess = () => res(r.result);
                r.onerror = () => res(null);
            });
            let toDelete = count - MAX_CACHE_SIZE;
            while(cursor && toDelete > 0) {
                this.memoryCache.delete(cursor.value.hash);
                store.delete(cursor.primaryKey);
                cursor = await new Promise<IDBCursorWithValue | null>(res => {
                    cursor!.continue();
                    // Need to check if request exists before adding listeners
                    const request = (cursor as any).request;
                    if (request) {
                        request.onsuccess = () => res(request.result);
                        request.onerror = () => res(null);
                    } else {
                        res(null);
                    }
                });
                toDelete--;
            }
        }
    }
}

export const persistentCache = new PersistentCache();