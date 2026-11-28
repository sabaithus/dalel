/**
 * Прогон честной оценки (SPEC §9.2) на размеченном наборе Codex.
 * Запуск: EVAL=1 LESSON=gamblers-fallacy npx vitest run eval/run.eval
 * Каждый диалог — один вызов той же функции оценки, что в продукте (assess + проверка доказательств кодом).
 * Результат: eval/runs/<lesson>-<время>.json — модель, N, сырые предсказания и метрики скорера.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { describe, it } from "vitest";
import { findLesson } from "../src/lib/lessons";
import { assess } from "../src/lib/engine/orchestrate";
import { scrub } from "../src/lib/privacy/scrub";
import type { Turn } from "../src/lib/engine/types";
import { GeminiProvider } from "../src/lib/llm/gemini";
import { score, type Labeled, type Prediction } from "./score";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

describe.runIf(process.env.EVAL === "1")("честная оценка на размеченном наборе", () => {
  const lessonId = process.env.LESSON ?? "gamblers-fallacy";
  it(lessonId, { timeout: 1_800_000 }, async () => {
    const lesson = findLesson(lessonId)!;
    // DATASET=holdout — слепой отложенный набор: прогоняется один раз, по его ошибкам ничего не правим
    const dataset = process.env.DATASET === "holdout" ? "holdout" : "labeled";
    const data = JSON.parse(readFileSync(`eval/data/${lessonId}.${dataset}.json`, "utf8")) as (Labeled & { turns: string[]; tags: string[] })[];
    const keys = (process.env.GEMINI_API_KEYS ?? "").split(",").filter(Boolean);
    const models = (process.env.LLM_MODELS ?? "gemini-3.6-flash,gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite").split(",");
    const llm = new GeminiProvider(keys, models);
    const filler = lesson.moves.find((m) => m.id === "ask_why")?.template ?? "Почему?";

    const predictions: Prediction[] = [];
    const raw: unknown[] = [];
    const usedModels: Record<string, number> = {};
    for (const item of data) {
      // Диалог как в продукте: реплика Боты, затем реплики студента через нейтральный вопрос Боты
      const turns: Turn[] = [{ id: "t1", role: "novice", text: lesson.novice.opening }];
      item.turns.forEach((s, i) => {
        if (i > 0) turns.push({ id: `t${turns.length + 1}`, role: "novice", text: filler });
        turns.push({ id: `t${turns.length + 1}`, role: "student", text: s });
      });
      const { verdicts } = await assess(llm, lesson.criteria, turns.map((t) => ({ ...t, text: scrub(t.text) })), `Диалог: ученик объясняет новичку тему «${lesson.title}».`);
      usedModels[llm.lastModel ?? "?"] = (usedModels[llm.lastModel ?? "?"] ?? 0) + 1;
      predictions.push({ id: item.id, pred: Object.fromEntries(Object.entries(verdicts).map(([k, v]) => [k, v.status])) });
      raw.push({ id: item.id, verdicts });
      process.stderr.write(".");
    }
    const metrics = score(data, predictions);
    const tag = dataset === "holdout" ? "holdout-" : "";
    const out = `eval/runs/${tag}${lessonId}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    const body = JSON.stringify({ lessonId, dataset, date: new Date().toISOString(), n: data.length, models: usedModels, metrics, predictions, raw }, null, 1);
    writeFileSync(out, body);
    writeFileSync(`eval/runs/latest-${tag}${lessonId}.json`, body); // это читает страница /proof
    process.stderr.write(`\nEVAL ${lessonId} → ${out}\n${JSON.stringify(metrics, null, 1).slice(0, 2500)}\n`);
  });
});
