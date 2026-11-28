import { z } from "zod";

export const StatusSchema = z.enum(["met", "partial", "missing"]);
export type Status = z.infer<typeof StatusSchema>;

const CriterionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1), // видят студент и преподаватель
  rubric: z.string().optional(), // уточнения границ met/partial/missing — только для модели
});
export type Criterion = z.infer<typeof CriterionSchema>;

const MoveSchema = z.object({
  id: z.string().min(1),
  when: z.object({
    met: z.array(z.string()).optional(),
    notMet: z.array(z.string()).optional(),
  }),
  template: z.string().min(1),
});
export type Move = z.infer<typeof MoveSchema>;

export const LessonSchema = z.object({
  id: z.string().min(1),
  lang: z.string().min(2),
  title: z.string().min(1),
  novice: z.object({
    name: z.string().min(1),
    persona: z.string().min(1),
    opening: z.string().min(1),
    /** Короткое заблуждение Боты для сцены («Решка теперь вероятнее»). */
    belief: z.string().min(1).optional(),
    closing: z.string().min(1).optional(),
  }),
  criteria: z.array(CriterionSchema).min(1),
  moves: z.array(MoveSchema).min(1),
  forbidden: z.array(z.string()),
  transfer: z.object({
    prompt: z.string().min(1),
    answers: z.array(z.object({ id: z.string(), label: z.string(), key: z.string() })).min(1),
    explanationPrompt: z.string().min(1),
    explanationCriteria: z.array(CriterionSchema).min(1),
  }),
});
export type Lesson = z.infer<typeof LessonSchema>;

export type Role = "novice" | "student";
export interface Turn {
  id: string; // t1, t2, ...
  role: Role;
  text: string;
}

/** Ответ модели на шаге assess — до проверки кодом. */
export const RawAssessmentSchema = z.object({
  criteria: z.array(
    z.object({
      id: z.string(),
      status: StatusSchema,
      evidence: z.array(z.string()),
      /** Реплики, где ученик противоречит или отказывается от сказанного. */
      counterEvidence: z.array(z.string()).default([]),
    }),
  ),
});
export type RawAssessment = z.input<typeof RawAssessmentSchema>;

/** Проверенный кодом результат по одному критерию. */
export interface Verdict {
  status: Status;
  evidence: string[]; // только ID реальных реплик ученика
  counterEvidence: string[]; // противоречащие реплики ученика — учитель видит их рядом
}
export type Verdicts = Record<string, Verdict>;
