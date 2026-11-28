import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export interface JsonRequest {
  system: string;
  user: string;
  schema: object; // JSON Schema ответа
  temperature?: number;
}

export interface LLMProvider {
  json(req: JsonRequest): Promise<unknown>;
}

const RETRYABLE = /\b(429|500|503|504)\b|quota|overload|high demand|unavailable|deadline|timeout|aborted/i;
// Ошибки конкретного ключа (протух, отозван, нет прав) — пробуем следующий ключ той же модели.
const KEY_PROBLEM = /\b(401|403)\b|api[ _]?key|permission[ _]denied|unauthenticated/i;

/**
 * Gemini с ротацией: перебирает модели (по порядку предпочтения) × ключи,
 * пока не получит валидный JSON. Ключи и модели — из env, чтобы менять без кода.
 */
export class GeminiProvider implements LLMProvider {
  private clients: GoogleGenAI[];
  private models: string[];
  private cursor = 0;

  constructor(keys: string[], models: string[], timeoutMs = 12000) {
    if (!keys.length) throw new Error("GEMINI_API_KEYS не задан");
    this.clients = keys.map((apiKey) => new GoogleGenAI({ apiKey, httpOptions: { timeout: timeoutMs } }));
    this.models = models;
  }

  async json(req: JsonRequest): Promise<unknown> {
    const errors: string[] = [];
    for (const model of this.models) {
      for (let i = 0; i < this.clients.length; i++) {
        const client = this.clients[(this.cursor + i) % this.clients.length];
        try {
          const res = await client.models.generateContent({
            model,
            contents: [{ role: "user", parts: [{ text: req.user }] }],
            config: {
              systemInstruction: req.system,
              responseMimeType: "application/json",
              responseJsonSchema: req.schema,
              temperature: req.temperature ?? 0.2,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          this.cursor = (this.cursor + i) % this.clients.length;
          return JSON.parse(res.text ?? "");
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          errors.push(`${model}: ${msg.slice(0, 120)}`);
          // ошибка запроса (не лимит и не ключ) — другой ключ не поможет, пробуем следующую модель
          if (!RETRYABLE.test(msg) && !KEY_PROBLEM.test(msg)) break;
        }
      }
    }
    throw new Error(`LLM недоступна: ${errors.slice(-3).join(" | ")}`);
  }
}

let singleton: LLMProvider | null = null;

export function getProvider(): LLMProvider {
  if (!singleton) {
    const keys = (process.env.GEMINI_API_KEYS ?? process.env.GEMINI_API_KEY ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const models = (process.env.LLM_MODELS ?? "gemini-3.6-flash,gemini-3.5-flash,gemini-3.5-flash-lite")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    singleton = new GeminiProvider(keys, models);
  }
  return singleton;
}
