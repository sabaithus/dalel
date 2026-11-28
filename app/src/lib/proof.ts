import gamblersRun from "../../eval/runs/latest-gamblers-fallacy.json";
import correlationRun from "../../eval/runs/latest-correlation-causation.json";
import heavierRun from "../../eval/runs/latest-heavier-falls-faster.json";

type Cell = { matrix: number[][] };
type Run = { lessonId: string; n: number; metrics: { byCriterion: Record<string, Cell> } };

/** Все прогоны, которые показывает сайт. Цифры считаются из файлов, не вписываются руками. */
export const RUNS = [gamblersRun, heavierRun, correlationRun] as unknown as Run[];

/** Что прогон выявил и что сделано — показывается под результатами урока. */
export const GENERAL_FINDING =
  "Общая закономерность трёх уроков: система почти не засчитывает лишнего, но строга к третьему, самому тонкому критерию. Это следствие осознанного правила оценки «не уверен — ставь статус ниже»: для оценивания пропустить верное объяснение безопаснее, чем засчитать отсутствующее, — пропуск преподаватель видит в отчёте и решает сам. Цена — лишние уточняющие вопросы студенту.";

export const RUN_NOTES: Record<string, string> = {
  "correlation-causation":
    "Ложных засчитываний — ноль. Третий критерий (как проверить причинность) система засчитывает строже разметки — см. общую закономерность выше.",
  "heavier-falls-faster":
    "Прогон выявил неоднозначность рубрики C3: единственный пример («сопротивление воздуха») модель поняла как требование и не засчитала другие верные границы применимости. Ложных засчитываний — ноль, но пропусков много. Рубрика уточнена; повторный прогон — после обновления квоты, он будет не слепым по отношению к этому набору.",
};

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
