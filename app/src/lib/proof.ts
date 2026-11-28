import beforeCorrelation from "../../eval/runs/before/latest-correlation-causation.json";
import beforeGamblers from "../../eval/runs/before/latest-gamblers-fallacy.json";
import beforeHeavier from "../../eval/runs/before/latest-heavier-falls-faster.json";
import gamblersRun from "../../eval/runs/latest-gamblers-fallacy.json";
import holdoutCorrelation from "../../eval/runs/latest-holdout-correlation-causation.json";
import holdoutGamblers from "../../eval/runs/latest-holdout-gamblers-fallacy.json";
import holdoutHeavier from "../../eval/runs/latest-holdout-heavier-falls-faster.json";
import correlationRun from "../../eval/runs/latest-correlation-causation.json";
import heavierRun from "../../eval/runs/latest-heavier-falls-faster.json";

type Cell = { matrix: number[][] };
type Run = { lessonId: string; n: number; date?: string; metrics: { byCriterion: Record<string, Cell> } };

/** Все прогоны, которые показывает сайт. Цифры считаются из файлов, не вписываются руками. */
export const RUNS = [gamblersRun, heavierRun, correlationRun] as unknown as Run[];

/** Что прогон выявил и что сделано — показывается под результатами урока. */
export const GENERAL_FINDING =
  "Система устроена так, чтобы не засчитывать лишнего: «не уверен — ставь статус ниже». Пропуск верного объяснения преподаватель видит в отчёте и решает сам, ложный зачёт — нет. Первый прогон показал, что из-за узких рубрик пропусков было слишком много; мы расширили рубрики и прогнали набор заново.";

export const RUN_NOTES: Record<string, string> = {
  "heavier-falls-faster":
    "Первый прогон выявил узкую рубрику C3: пример «сопротивление воздуха» модель приняла за требование и пропускала 76% верных объяснений. Рубрика расширена — пропуски упали до 0% без единого ложного зачёта. Прогон не слепой: правка делалась по ошибкам этого же набора.",
  "correlation-causation":
    "Рубрика C3 требовала только «сравнение групп»; другие верные способы проверки (пересчёт на жителя, сравнение одного города в разные годы) не засчитывались — 67% пропусков. После расширения рубрики — 0%, ложных зачётов нет. Прогон не слепой.",
  "gamblers-fallacy":
    "Расширение рубрики C3 пропуски не изменило (24%) — это открытая задача. В прошлом прогоне здесь был единственный ложный зачёт; в этом — ни одного, но один случай не делает выводов.",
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

/** Прогоны до правки рубрик третьих критериев — для честного сравнения «до / после». */
export const BEFORE_RUNS = [beforeGamblers, beforeHeavier, beforeCorrelation] as unknown as Run[];

/** Ложные зачёты и пропуски понимания по набору прогонов (все критерии). */
export function errorRates(runs: Run[]) {
  let fcW = 0, fcN = 0, mrW = 0, mrN = 0;
  for (const run of runs)
    for (const c of Object.values(run.metrics.byCriterion)) {
      fcN += c.matrix[0].reduce((a, b) => a + b, 0);
      fcW += c.matrix[0][2];
      mrN += c.matrix[2].reduce((a, b) => a + b, 0);
      mrW += c.matrix[2][0] + c.matrix[2][1];
    }
  return { falseCredit: fcN ? fcW / fcN : null, fcW, fcN, missed: mrN ? mrW / mrN : null, mrW, mrN };
}

/** Слепой отложенный набор: прогнан один раз, разметка заморожена (SHA256), по его ошибкам ничего не правили. */
export const HOLDOUT_RUNS = [holdoutGamblers, holdoutHeavier, holdoutCorrelation] as unknown as Run[];
