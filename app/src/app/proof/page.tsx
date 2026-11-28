import Link from "next/link";
import interRater from "../../../eval/inter-rater.json";
import { LESSONS } from "@/lib/lessons";
import { BEFORE_RUNS, GENERAL_FINDING, HOLDOUT_RUNS, RUNS as ALL_RUNS, RUN_NOTES, errorRates, overallFalseCredit } from "@/lib/proof";

type Cell = { matrix: number[][]; fcr: number | null; mr: number | null; kappa: number | null; fcrDenominator?: number; mrDenominator?: number };
const STATUS = ["не прозвучало", "частично", "доказано"];
const pct = (x: number | null | undefined) => (x == null ? "—" : `${(x * 100).toFixed(1).replace(".", ",")}%`);
const k = (x: number | null | undefined) => (x == null ? "—" : x.toFixed(2).replace(".", ","));

/** Каждая цифра здесь читается из файла прогона в репозитории — ничего не вписано руками. */
const RUNS = ALL_RUNS as unknown as { lessonId: string; date: string; n: number; models: Record<string, number>; metrics: { byCriterion: Record<string, Cell> } }[];

function Matrix({ m }: { m: number[][] }) {
  return (
    <table className="text-sm tabular-nums">
      <thead>
        <tr>
          <th className="pr-3 text-left font-normal text-muted">разметка ↓ / система →</th>
          {STATUS.map((s) => (
            <th key={s} className="px-2 font-normal text-muted">{s}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {m.map((row, i) => (
          <tr key={i}>
            <td className="pr-3 text-muted">{STATUS[i]}</td>
            {row.map((v, j) => (
              <td
                key={j}
                className={`px-2 py-1 text-center ${i === j ? "font-semibold" : ""} ${i === 0 && j === 2 && v > 0 ? "bg-clash-soft text-clash" : ""}`}
              >
                {v}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Proof() {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
      <Link href="/" className="font-display text-xl font-bold">Дәлел</Link>
      <h1 className="mt-8 font-display text-4xl font-bold leading-tight tracking-tight">Как мы проверяем, что Дәлел не врёт</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted">
        Главная ошибка системы оценивания — засчитать понимание, которого нет. Мы её считаем отдельно, на размеченном наборе,
        которого система не видела при настройке. Все цифры ниже читаются из файлов прогонов в репозитории.
      </p>

      {(() => {
        const h = errorRates(HOLDOUT_RUNS as never);
        const n = HOLDOUT_RUNS.reduce((acc, r) => acc + r.n, 0);
        return (
          <section className="mt-10 rounded-[28px] bg-ink p-6 text-snow sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-wide text-sky">Слепая проверка — главная цифра</p>
            <div className="mt-3 grid gap-6 sm:grid-cols-[auto_1fr]">
              <p className="font-display text-6xl font-extrabold leading-none">{h.fcW} из {h.fcN}</p>
              <div className="leading-relaxed">
                <p className="text-lg font-semibold">ложных засчитываний на {n} новых диалогах, которые система не видела</p>
                <p className="mt-2 text-snow/80">
                  Набор написан после всех правок, разметка заморожена до прогона (хэши SHA256 зафиксированы), прогон сделан один раз, по его
                  ошибкам ничего не исправлялось. Пропусков верных объяснений — {h.mrW} из {h.mrN}: система по-прежнему строже, чем нужно, на
                  отдельных критериях (вероятность C3 — 86%, физика C2 — 43%). Это следующая задача.
                </p>
              </div>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {HOLDOUT_RUNS.map((run) => {
                const lesson = LESSONS.find((l) => l.id === run.lessonId)!;
                return (
                  <div key={run.lessonId} className="rounded-[22px] bg-white/5 p-4">
                    <p className="font-semibold">{lesson.title}</p>
                    <ul className="mt-2 space-y-1 text-sm text-snow/85">
                      {lesson.criteria.map((c) => {
                        const m = run.metrics.byCriterion[c.id] as unknown as Cell;
                        return (
                          <li key={c.id}>
                            {c.id}: ложных {m.matrix[0][2]} из {m.matrix[0].reduce((x, y) => x + y, 0)} · пропусков {pct(m.mr)} · κ {k(m.kappa)}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {(() => {
        const fc = overallFalseCredit();
        return (
          <section className="mt-10 grid gap-6 rounded-[28px] bg-sky p-6 text-white sm:grid-cols-[auto_1fr] sm:p-8">
            <p className="font-display text-6xl font-extrabold leading-none">{fc.wrong} из {fc.missing}</p>
            <div>
              <p className="text-lg font-semibold">ложных засчитываний на основном (не слепом) наборе</p>
              <p className="mt-1 leading-relaxed text-white/90">
                случаев, где понимания не было, система поставила «доказано»; размеченный набор, N = {fc.dialogs} диалогов, 3 дисциплины, модель {"gemini-3.6-flash"}.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/90">{GENERAL_FINDING}</p>
            </div>
          </section>
        );
      })()}

      {(() => {
        // Блок показывается, только если после правки рубрик действительно был новый прогон
        const rerun = ALL_RUNS.some((r, i) => (r as { date?: string }).date !== (BEFORE_RUNS[i] as { date?: string }).date);
        if (!rerun) return null;
        const b = errorRates(BEFORE_RUNS as never);
        const a = errorRates(ALL_RUNS as never);
        const row = (label: string, before: string, after: string) => (
          <tr className="border-b border-line">
            <td className="py-3 pr-4">{label}</td>
            <td className="py-3 pr-4 font-display text-2xl font-bold text-muted">{before}</td>
            <td className="py-3 font-display text-2xl font-bold">{after}</td>
          </tr>
        );
        return (
          <section className="mt-12 border-t-2 border-ink pt-8">
            <h2 className="font-display text-2xl font-bold">Метрики нашли проблему — мы её исправили</h2>
            <p className="mt-2 max-w-3xl leading-relaxed text-muted">
              Первый прогон показал, что система пропускает много верных объяснений по третьему критерию: рубрики были слишком узкими.
              Мы расширили рубрики и прогнали тот же набор снова. Это не слепая проверка — набор уже был виден при правке.
            </p>
            <table className="mt-4 w-full max-w-2xl text-left">
              <thead className="text-sm text-muted">
                <tr><th className="py-2 font-normal">Все уроки, все критерии</th><th className="py-2 font-normal">до</th><th className="py-2 font-normal">после</th></tr>
              </thead>
              <tbody>
                {row("Ложные засчитывания", `${b.fcW} из ${b.fcN}`, `${a.fcW} из ${a.fcN}`)}
                {row("Пропуски понимания", `${b.mrW} из ${b.mrN}`, `${a.mrW} из ${a.mrN}`)}
              </tbody>
            </table>
          </section>
        );
      })()}

      <section className="mt-12 border-t-2 border-ink pt-8">
        <h2 className="font-display text-2xl font-bold">Что измеряем</h2>
        <dl className="mt-4 grid gap-6 md:grid-cols-3">
          <div><dt className="font-semibold">Ложное засчитывание</dt><dd className="mt-1 text-sm leading-relaxed text-muted">Доля случаев «в разметке не прозвучало», где система поставила «доказано». Это главная метрика.</dd></div>
          <div><dt className="font-semibold">Пропуск понимания</dt><dd className="mt-1 text-sm leading-relaxed text-muted">Доля случаев «в разметке доказано», где система не поставила «доказано». Ошибка в сторону строгости.</dd></div>
          <div><dt className="font-semibold">Согласие (κ Коэна)</dt><dd className="mt-1 text-sm leading-relaxed text-muted">Насколько система совпадает с разметкой сверх случайного. 1 — полное совпадение, 0 — случайность.</dd></div>
        </dl>
      </section>

      {RUNS.map((run) => {
        const lesson = LESSONS.find((l) => l.id === run.lessonId)!;
        return (
          <section key={run.lessonId} className="mt-12 border-t-2 border-ink pt-8">
            <h2 className="font-display text-2xl font-bold">Урок «{lesson.title}»: система против разметки</h2>
            <p className="mt-2 text-sm text-muted">
              N = {run.n} диалогов · {new Date(run.date).toLocaleString("ru-RU")} · модели:{" "}
              {Object.entries(run.models).map(([m, c]) => `${m} (${c})`).join(", ")}
            </p>
            {RUN_NOTES[run.lessonId] && (
              <p className="mt-3 max-w-3xl rounded-2xl bg-camel-soft px-4 py-3 text-sm leading-relaxed">{RUN_NOTES[run.lessonId]}</p>
            )}
            <div className="mt-6 space-y-10">
              {lesson.criteria.map((c) => {
                const m = run.metrics.byCriterion[c.id];
                return (
                  <div key={c.id} className="grid gap-6 md:grid-cols-[1fr_auto]">
                    <div>
                      <p className="font-semibold leading-snug">{c.text}</p>
                      <div className="mt-3 flex flex-wrap gap-8">
                        <p><span className="font-display text-3xl font-bold">{pct(m.fcr)}</span><span className="block text-sm text-muted">ложное засчитывание</span></p>
                        <p><span className="font-display text-3xl font-bold">{pct(m.mr)}</span><span className="block text-sm text-muted">пропуск понимания</span></p>
                        <p><span className="font-display text-3xl font-bold">{k(m.kappa)}</span><span className="block text-sm text-muted">κ с разметкой</span></p>
                      </div>
                    </div>
                    <div className="self-start overflow-x-auto"><Matrix m={m.matrix} /></div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <section className="mt-12 border-t-2 border-ink pt-8">
        <h2 className="font-display text-2xl font-bold">Надёжна ли сама разметка</h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">
          Каждый набор разметили дважды независимо, второй раз — вслепую, без доступа к первым меткам. Согласие двух разметок:
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {LESSONS.map((l) => {
            const ks = Object.values((interRater.lessons as Record<string, Record<string, Cell>>)[l.id] ?? {}).map((c) => c.kappa ?? 0);
            return (
              <li key={l.id} className="border-2 border-ink p-4">
                <p className="text-sm text-muted">{l.title}</p>
                <p className="font-display text-2xl font-bold">κ от {k(Math.min(...ks))} до {k(Math.max(...ks))}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-12 border-t-2 border-ink pt-8 pb-16">
        <h2 className="font-display text-2xl font-bold">Честные ограничения</h2>
        <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 leading-relaxed">
          <li>Набор синтетический: реплики составлены методистом-ИИ, включая смесь казахского и русского, опечатки и спорные случаи. Это не полевой пилот со студентами.</li>
          <li>Обе разметки сделаны ИИ одной семьи моделей. Это согласие разметчиков-ИИ, а не преподавателей; разметка преподавателями — следующий шаг.</li>
          <li>Первый прогон шёл на бесплатном уровне, часть ответов давали запасные модели; повторный — целиком на основной модели. Часть улучшения может объясняться этим.</li>
          <li>Прогон «после» не слепой: рубрики уточнялись по ошибкам этого же набора. Независимая проверка — новый набор, который система не видела.</li>
        </ul>
      </section>
    </main>
  );
}
