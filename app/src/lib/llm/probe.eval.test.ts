/** Проверка доступности моделей: PROBE=1 npx vitest run probe.eval */
import { existsSync } from "node:fs";
import { describe, it } from "vitest";
import { GeminiProvider } from "./gemini";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
describe.runIf(process.env.PROBE === "1")("доступность моделей", () => {
  const keys = (process.env.GEMINI_API_KEYS ?? "").split(",");
  for (const m of ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3.7-flash"]) {
    it(m, { timeout: 120_000 }, async () => {
      const t = Date.now();
      try {
        await new GeminiProvider(keys, [m], 15000).json({ system: "Ответь JSON.", user: "Скажи ok", schema: { type: "object", properties: { ok: { type: "string" } }, required: ["ok"] } });
        process.stderr.write(`PROBE ${m}: OK ${Date.now() - t} ms
`);
      } catch (e) {
        process.stderr.write(`PROBE ${m}: FAIL ${(e as Error).message.match(/"code":(\d+)/)?.[1] ?? (e as Error).message.slice(0, 80)}
`);
      }
    });
  }
});
