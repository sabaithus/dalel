import gamblersRun from "../../eval/runs/latest-gamblers-fallacy.json";

type Cell = { matrix: number[][] };
type Run = { lessonId: string; n: number; metrics: { byCriterion: Record<string, Cell> } };

/** Все прогоны, которые показывает сайт. Цифры считаются из файлов, не вписываются руками. */
export const RUNS = [gamblersRun] as unknown as Run[];

/** Ложное засчитывание по всем критериям: «не прозвучало» в разметке → «доказано» у системы. */
export function overallFalseCredit() {
  let wrong = 0;
  let missing = 0;
  for (const run of RUNS)
    for (const c of Object.values(run.metrics.byCriterion)) {
      missing += c.matrix[0].reduce((a, b) => a + b, 0);
      wrong += c.matrix[0][2];
    }
  return { wrong, missing, rate: missing ? wrong / missing : null, dialogs: RUNS.reduce((a, r) => a + r.n, 0) };
}
