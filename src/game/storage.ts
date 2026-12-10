import type { Progress } from './types';

export const LEVEL_COUNT = 10;
export const MERCY_THRESHOLD = 12;

const STORAGE_KEY = 'trust-me-progress-v1';

export function defaultProgress(): Progress {
  return {
    unlocked: 0,
    completed: Array.from({ length: LEVEL_COUNT }, () => false),
    totalDeaths: 0,
    bestDeaths: Array.from({ length: LEVEL_COUNT }, () => 0),
    muted: false,
    mercyUsed: Array.from({ length: LEVEL_COUNT }, () => false),
  };
}

function normalizeArray(value: unknown, length: number, fallback: boolean[]): boolean[] {
  if (!Array.isArray(value)) return [...fallback];
  return Array.from({ length }, (_, i) => Boolean(value[i]));
}

function normalizeNumbers(value: unknown, length: number): number[] {
  if (!Array.isArray(value)) return Array.from({ length }, () => 0);
  return Array.from({ length }, (_, i) => {
    const n = Number(value[i]);
    return Number.isFinite(n) ? n : 0;
  });
}

export function loadProgress(): Progress {
  const base = defaultProgress();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Progress>;
    return {
      unlocked: Math.max(0, Math.min(LEVEL_COUNT - 1, Number(parsed.unlocked) || 0)),
      completed: normalizeArray(parsed.completed, LEVEL_COUNT, base.completed),
      totalDeaths: Math.max(0, Number(parsed.totalDeaths) || 0),
      bestDeaths: normalizeNumbers(parsed.bestDeaths, LEVEL_COUNT),
      muted: Boolean(parsed.muted),
      mercyUsed: normalizeArray(parsed.mercyUsed, LEVEL_COUNT, base.mercyUsed),
    };
  } catch {
    return base;
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Private browsing, storage full, etc. The game still works for this session.
  }
}

export function resetProgress(): Progress {
  const fresh = defaultProgress();
  saveProgress(fresh);
  return fresh;
}
