import { describe, expect, it, vi } from 'vitest';
import { CHUNK_RELOAD_STORAGE_KEY, lazyImportWithRetry, SessionStorageLike } from './lazyWithRetry';

function createMemoryStorage(): SessionStorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

describe('lazyImportWithRetry', () => {
  it('reloads once on ChunkLoadError and never reloads a second time', async () => {
    const storage = createMemoryStorage();
    const reload = vi.fn();
    const chunkError = Object.assign(new Error('Failed to fetch dynamically imported module: /assets/Foo.js'), {
      name: 'ChunkLoadError',
    });

    // First failure triggers reload once and sets sessionStorage guard
    const firstPromise = lazyImportWithRetry(
      () => Promise.reject(chunkError),
      storage,
      reload
    );
    // Let microtask settle
    await new Promise(r => setTimeout(r, 0));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(storage.getItem(CHUNK_RELOAD_STORAGE_KEY)).toBe('1');
    void firstPromise;

    // Second failure (after reload) must NOT reload again and must throw to ErrorBoundary
    await expect(
      lazyImportWithRetry(() => Promise.reject(chunkError), storage, reload)
    ).rejects.toThrow('dynamically imported module');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('clears the reload guard after a successful import', async () => {
    const storage = createMemoryStorage();
    storage.setItem(CHUNK_RELOAD_STORAGE_KEY, '1');
    const reload = vi.fn();
    const Dummy = () => null;

    const mod = await lazyImportWithRetry(
      () => Promise.resolve({ default: Dummy }),
      storage,
      reload
    );

    expect(mod.default).toBe(Dummy);
    expect(storage.getItem(CHUNK_RELOAD_STORAGE_KEY)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not reload and rethrows immediately when storage is null', async () => {
    const reload = vi.fn();
    const chunkError = Object.assign(new Error('Failed to fetch dynamically imported module: /assets/Bar.js'), {
      name: 'ChunkLoadError',
    });

    await expect(
      lazyImportWithRetry(() => Promise.reject(chunkError), null, reload)
    ).rejects.toThrow('dynamically imported module');
    expect(reload).not.toHaveBeenCalled();
  });
});
