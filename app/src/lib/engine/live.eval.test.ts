/**
 * Живая проверка на реальной модели. Запуск: LIVE=1 npx vitest run live.eval
 * Не входит в обычный `npm test` (тратит квоту).
 */
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import casesJson from "../../../content/gamblers-fallacy.cases.json";
import lessonJson from "../../../content/gamblers-fallacy.json";
import transferCases from "../../../content/gamblers-fallacy.transfer-cases.json";
import { getProvider } from "../llm/gemini";
import { runTransfer, runTurn } from "./orchestrate";
import { startDialog } from "./session";
import { LessonSchema } from "./types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const lesson = LessonSchema.parse(lessonJson);
type Case = { name: string; studentTurns: string[]; expected: { finalMove: string; criteria: Record<string, string>; counterEvidence?: Record<string, boolean> } };

describe.runIf(process.env.LIVE === "1")("живая модель: эталонные диалоги", () => {
  for (const c of casesJson as Case[]) {
    it(c.name, { timeout: 120_000 }, async () => {
      let state = startDialog(lesson);
      const log: string[] = [`novice: ${state.turns[0].text}`];
      for (const s of c.studentTurns) {
        if (state.closed) {
          log.push(`(диалог закрыт кодом до реплики: ${s})`);
          break;
        }
        const t0 = Date.now();
        const r = await runTurn(getProvider(), lesson, state, s);
        log.push(`  ⏱ ${Date.now() - t0} ms`);
        state = r.state;
        const last = state.turns[state.turns.length - 1];
        log.push(`student: ${s}`, `novice[${r.trace.noviceSource}${r.trace.blocked.length ? " blocked:" + r.trace.blocked : ""}]: ${last.text}`);
      }
      const got = Object.fromEntries(Object.entries(state.verdicts).map(([k, v]) => [k, v.status]));
      console.log(`\n=== ${c.name}\n${log.join("\n")}\n→ move=${state.lastMove} got=${JSON.stringify(got)} expected=${JSON.stringify(c.expected.criteria)}`);
      expect(state.lastMove).toBe(c.expected.finalMove);
      expect(got).toEqual(c.expected.criteria);
      for (const [cid, want] of Object.entries(c.expected.counterEvidence ?? {}))
        expect(state.verdicts[cid].counterEvidence.length > 0, `counterEvidence ${cid}`).toBe(want);
    });
  }
  for (const tc of transferCases as { name: string; explanation: string; expected: Record<string, string> }[]) {
    it(`перенос: ${tc.name}`, { timeout: 60_000 }, async () => {
      const r = await runTransfer(getProvider(), lesson, { A1: "2/3", A2: "1/2" }, tc.explanation);
      const got = Object.fromEntries(Object.entries(r.verdicts).map(([k, v]) => [k, v.status]));
      console.log(`
=== перенос: ${tc.name}
${tc.explanation}
→ got=${JSON.stringify(got)} expected=${JSON.stringify(tc.expected)}`);
      expect(got).toEqual(tc.expected);
    });
  }
  it("карточка переноса: верные числа и полное объяснение", { timeout: 60_000 }, async () => {
    const r = await runTransfer(getProvider(), lesson, { A1: "2/3", A2: "0,5" },
      "Если шар вернули, в мешке снова 2 синих из 3, всё как в начале. Если не вернули, остался 1 синий и 1 красный — состав изменился.");
    console.log(JSON.stringify(r, null, 1));
    expect(r.answers.every((a) => a.ok)).toBe(true);
    expect(r.verdicts.T1.status).toBe("met");
  });
});
