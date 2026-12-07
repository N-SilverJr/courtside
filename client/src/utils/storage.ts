import type { StateStorage } from 'zustand/middleware';

/** In-memory fallback when localStorage is unavailable (blocked cookies, SSR, tests). */
function memoryStorage(): StateStorage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

let resolved: StateStorage | null = null;

/** localStorage if it actually works, otherwise memory. */
export function safeStorage(): StateStorage {
  if (resolved) return resolved;
  try {
    const s = window.localStorage;
    const probe = '__courtside_probe__';
    s.setItem(probe, probe);
    s.removeItem(probe);
    resolved = s;
  } catch {
    resolved = memoryStorage();
  }
  return resolved;
}
