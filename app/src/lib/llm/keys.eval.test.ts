/** Квота по каждому ключу на одной модели: KEYS=1 MODEL=gemini-3.6-flash npx vitest run keys.eval */
import { existsSync } from "node:fs";
import { describe, it } from "vitest";
import { GeminiProvider } from "./gemini";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
describe.runIf(process.env.KEYS === "1")("квота по ключам", () => {
  const keys = (process.env.GEMINI_API_KEYS ?? "").split(",").filter(Boolean);
  const model = process.env.MODEL ?? "gemini-3.6-flash";
  it("каждый ключ", { timeout: 300_000 }, async () => {
    for (let i = 0; i < keys.length; i++) {
      try {
        await new GeminiProvider([keys[i]], [model]).json({ system: "JSON", user: "ok", schema: { type: "object", properties: { ok: { type: "string" } }, required: ["ok"] } });
        process.stderr.write(`KEY ${i + 1}: OK\n`);
      } catch (e) {
        process.stderr.write(`KEY ${i + 1}: FAIL ${(e as Error).message.match(/"code":(\d+)/)?.[1] ?? "?"}\n`);
      }
    }
  });
});
