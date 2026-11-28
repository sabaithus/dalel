import gamblers from "../../content/gamblers-fallacy.json";
import { LessonSchema, type Lesson } from "./engine/types";

const LESSONS: Record<string, Lesson> = Object.fromEntries(
  [gamblers].map((raw) => {
    const l = LessonSchema.parse(raw);
    return [l.id, l];
  }),
);

export function getLesson(id: string): Lesson | null {
  return LESSONS[id] ?? null;
}

export const LESSON_IDS = Object.keys(LESSONS);
