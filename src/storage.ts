import { useEffect, useState } from 'react';

const PREFIX = 'chess-clock.';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function loadRaw<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage non disponibile: ignoriamo */
  }
}

/** useState persistito in localStorage */
export function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = loadRaw<T>(key);
    if (stored === null) return initial;
    if (Array.isArray(initial)) return stored;
    return typeof initial === 'object' && initial !== null ? { ...initial, ...stored } : stored;
  });
  useEffect(() => save(key, value), [key, value]);
  return [value, setValue] as const;
}
