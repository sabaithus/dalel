"use client";
import type { TransferResult } from "./engine/orchestrate";
import type { DialogState } from "./engine/session";

export type AiMode = "self" | "limited" | "allowed";
export const MODE_LABEL: Record<AiMode, string> = {
  self: "Самостоятельно, без ИИ",
  limited: "Ограниченное применение ИИ",
  allowed: "Применение ИИ разрешено",
};

export interface SavedSession {
  id: string;
  lessonId: string;
  mode: AiMode;
  alias: string; // псевдоним, задаёт ученик; в модель не отправляется
  createdAt: string;
  dialog: DialogState;
  followUps: Record<string, string>;
  transfer: TransferResult | null;
  /** Подпись сервера на диалог + задачу + подсказки: преподаватель проверяет подлинность. */
  reportToken?: string;
  /** Решение преподавателя по каждому критерию — финальное слово за человеком. */
  teacher: Record<string, "agree" | "disagree" | undefined>;
}

const KEY = "dalel.sessions.v1";

export function loadSessions(): SavedSession[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveSession(s: SavedSession) {
  const all = loadSessions().filter((x) => x.id !== s.id);
  localStorage.setItem(KEY, JSON.stringify([s, ...all].slice(0, 50)));
}

export function getSession(id: string): SavedSession | null {
  return loadSessions().find((s) => s.id === id) ?? null;
}

export function deleteSession(id: string) {
  localStorage.setItem(KEY, JSON.stringify(loadSessions().filter((s) => s.id !== id)));
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}
