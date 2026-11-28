import { isEffectivelyMet } from "./moves";
import type { DialogState } from "./session";
import type { Lesson } from "./types";

export type BotaMood = "confident" | "puzzled" | "thinking" | "aha";

/** Состояние Боты решает код — по ходу, который выбрал движок (DESIGN.md). */
export function botaMood(state: DialogState, waiting = false): BotaMood {
  if (waiting) return "thinking";
  switch (state.lastMove) {
    case "concede":
      return "aha";
    case "ask_why":
      return "puzzled";
    case "fallback":
      return "thinking";
    default:
      return state.closed ? "thinking" : "confident";
  }
}

/** Уверенность Боты в заблуждении: 90% минус доля подтверждённых критериев × 80%. */
export function botaConfidence(lesson: Lesson, state: DialogState): number {
  const met = lesson.criteria.filter((c) => isEffectivelyMet(state.verdicts[c.id])).length;
  return Math.round(90 - (met / lesson.criteria.length) * 80);
}

export const MOOD_LABEL: Record<BotaMood, string> = {
  confident: "уверен в себе",
  puzzled: "озадачен",
  thinking: "думает",
  aha: "дошло!",
};
