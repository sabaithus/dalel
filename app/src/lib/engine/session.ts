import { emptyVerdicts } from "./evidence";
import type { Lesson, Role, Turn, Verdicts } from "./types";

/** Сколько реплик ученика максимум в диалоге (после этого диалог закрывается кодом). */
export const MAX_STUDENT_TURNS = 3;
export const DEFAULT_CLOSING = "Спасибо! Мне надо ещё подумать над этим.";

export interface DialogState {
  turns: Turn[];
  verdicts: Verdicts;
  closed: boolean;
  lastMove: string | null;
}

export function startDialog(lesson: Lesson): DialogState {
  return {
    turns: [{ id: "t1", role: "novice", text: lesson.novice.opening }],
    verdicts: emptyVerdicts(lesson.criteria),
    closed: false,
    lastMove: null,
  };
}

export function appendTurn(turns: Turn[], role: Role, text: string): Turn[] {
  return [...turns, { id: `t${turns.length + 1}`, role, text }];
}

export function studentTurnCount(turns: Turn[]): number {
  return turns.filter((t) => t.role === "student").length;
}

/** Закрывает ли выбранный move диалог. Решение кода, не модели. */
export function shouldClose(moveId: string, turns: Turn[]): boolean {
  return moveId === "concede" || studentTurnCount(turns) >= MAX_STUDENT_TURNS;
}
