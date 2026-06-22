import { useState, useEffect, useCallback, useRef } from 'react';

const STORAGE_KEY = 'mcp-learning-harness';

interface PersistedData {
  events: unknown[];
  actions: unknown[];
  terms: unknown[];
  coachMessages: unknown[];
  lastSaved: string;
}

export function loadFromStorage(): PersistedData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as PersistedData;
    if (Date.now() - new Date(data.lastSaved).getTime() > 7 * 24 * 60 * 60 * 1000) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export function saveToStorage(data: { events: unknown[]; actions: unknown[]; terms: unknown[]; coachMessages?: unknown[] }): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, lastSaved: new Date().toISOString() }));
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function clearStorage(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function usePersistedState<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY}:${key}`);
      return raw ? JSON.parse(raw) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    try {
      localStorage.setItem(`${STORAGE_KEY}:${key}`, JSON.stringify(state));
    } catch {}
  }, [key, state]);

  return [state, setState];
}
