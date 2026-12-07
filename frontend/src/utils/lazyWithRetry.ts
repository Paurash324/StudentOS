import { ComponentType, lazy, LazyExoticComponent } from 'react';

export const CHUNK_RELOAD_STORAGE_KEY = 'studentos:chunk-reload';

export interface SessionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; message?: string };
  if (err.name === 'ChunkLoadError') return true;
  const msg = typeof err.message === 'string' ? err.message : '';
  return (
    msg.includes('dynamically imported module') ||
    msg.includes('Importing a module script failed')
  );
}

function getDefaultSessionStorage(): SessionStorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export async function lazyImportWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  storage: SessionStorageLike | null = getDefaultSessionStorage(),
  reload: () => void = () => window.location.reload()
): Promise<{ default: T }> {
  try {
    const mod = await importer();
    try {
      storage?.removeItem(CHUNK_RELOAD_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return mod;
  } catch (error) {
    if (isChunkLoadError(error)) {
      if (!storage) {
        throw error;
      }

      let alreadyReloaded = false;
      try {
        alreadyReloaded = storage.getItem(CHUNK_RELOAD_STORAGE_KEY) === '1';
      } catch {
        alreadyReloaded = true;
      }

      if (!alreadyReloaded) {
        try {
          storage.setItem(CHUNK_RELOAD_STORAGE_KEY, '1');
        } catch {
          // If sessionStorage is blocked, do not risk a reload loop.
          throw error;
        }
        reload();
        // Keep Suspense pending while the browser navigates/reloads.
        return new Promise<{ default: T }>(() => {});
      }
    }
    throw error;
  }
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(() => lazyImportWithRetry(importer));
}
