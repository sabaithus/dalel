import gamblers from "../../content/gamblers-fallacy.json";
import { LessonSchema, type Lesson } from "./engine/types";

// Контент публичный (без ключей ответа? — ключи нужны в отчёте преподавателя), поэтому его можно отдавать клиенту.
const lessons: Lesson[] = [LessonSchema.parse(gamblers)];
export function getLessonClient(id: string): Lesson | null {
  return lessons.find((l) => l.id === id) ?? null;
}
