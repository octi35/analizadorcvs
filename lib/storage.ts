"use client";

import type { StoredAnalysis, StoredRanking } from "./types";

const HISTORY_KEY = "cvision:history:v2";
const RANKING_KEY = "cvision:last-ranking:v2";
const MAX_HISTORY = 10;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isValid(a: StoredAnalysis | null | undefined): a is StoredAnalysis {
  return !!a?.id && !!a.analysis?.candidato && !!a.analysis?.ats;
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function getHistory(): StoredAnalysis[] {
  const list = read<StoredAnalysis[]>(HISTORY_KEY);
  return Array.isArray(list) ? list.filter(isValid) : [];
}

export function saveAnalysis(entry: StoredAnalysis): void {
  let list = [entry, ...getHistory().filter((h) => h.id !== entry.id)].slice(0, MAX_HISTORY);
  // Si el storage se llena, vamos soltando los más viejos
  while (!write(HISTORY_KEY, list) && list.length > 1) {
    list = list.slice(0, -1);
  }
}

export function getAnalysis(id: string | null): StoredAnalysis | null {
  const list = getHistory();
  if (!id) return list[0] ?? null;
  return list.find((h) => h.id === id) ?? null;
}

export function removeAnalysis(id: string): void {
  write(HISTORY_KEY, getHistory().filter((h) => h.id !== id));
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* noop */
  }
}

export function saveRanking(r: StoredRanking): boolean {
  return write(RANKING_KEY, r);
}

export function getRanking(): StoredRanking | null {
  const r = read<StoredRanking>(RANKING_KEY);
  return r && Array.isArray(r.candidates) && r.candidates.length > 0 ? r : null;
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `hace ${d} día${d !== 1 ? "s" : ""}`;
  return new Date(iso).toLocaleDateString("es-AR");
}
