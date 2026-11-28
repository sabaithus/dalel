import type { Lesson, Move, Verdicts } from "./types";

/** Первый move, у которого выполнены все условия. Решает код, не модель. */
export function selectMove(lesson: Lesson, verdicts: Verdicts): Move {
  const isMet = (id: string) => verdicts[id]?.status === "met";
  const move = lesson.moves.find(
    (m) => (m.when.met ?? []).every(isMet) && (m.when.notMet ?? []).every((id) => !isMet(id)),
  );
  // Валидный контент всегда заканчивается move с пустым when; страховка на случай ошибки контента.
  return move ?? lesson.moves[lesson.moves.length - 1];
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

/** Подстроки из forbidden, найденные в тексте (без учёта регистра и ё/е). */
export function findForbidden(text: string, forbidden: string[]): string[] {
  const t = norm(text);
  return forbidden.filter((f) => t.includes(norm(f)));
}
