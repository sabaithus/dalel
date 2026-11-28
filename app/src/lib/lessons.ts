import correlation from "../../content/correlation-causation.json";
import gamblers from "../../content/gamblers-fallacy.json";
import heavier from "../../content/heavier-falls-faster.json";
import { LessonSchema, type Lesson } from "./engine/types";

/** Реестр уроков. Урок — это данные (SPEC §4): новый урок = новый JSON + строка здесь. */
export const LESSONS: Lesson[] = [gamblers, heavier, correlation].map((raw) => LessonSchema.parse(raw));

/** Подписи для каталога — дисциплина урока. */
export const SUBJECT: Record<string, string> = {
  "gamblers-fallacy": "Вероятность",
  "heavier-falls-faster": "Физика",
  "correlation-causation": "Критическое мышление",
};

export function findLesson(id: string): Lesson | null {
  return LESSONS.find((l) => l.id === id) ?? null;
}
