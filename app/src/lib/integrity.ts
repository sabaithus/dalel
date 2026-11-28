import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Целостность оценивания (SPEC §9.1). Сервер подписывает состояние диалога и итоговый отчёт
 * HMAC-SHA256 секретом, которого нет у клиента. Подделать «доказано» в браузере нельзя:
 * подпись не сойдётся.
 */

/** Стабильная сериализация: ключи объектов по алфавиту, undefined отбрасывается. */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const entries = Object.entries(v as Record<string, unknown>)
    .filter(([, x]) => x !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(",")}}`;
}

export function sign(payload: unknown, secret: string): string {
  return createHmac("sha256", secret).update(canonical(payload)).digest("base64url");
}

export function verify(payload: unknown, signature: string | undefined | null, secret: string): boolean {
  if (!signature) return false;
  const expected = Buffer.from(sign(payload, secret));
  const got = Buffer.from(signature);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

export function getSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  // В продакшене без секрета работать нельзя: иначе подпись можно подделать.
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET не задан");
  return "dev-only-secret-not-for-production-000000";
}

export const statePayload = (lessonId: string, state: unknown) => ({ v: 1, kind: "dialog", lessonId, state });
export const reportPayload = (lessonId: string, dialog: unknown, transfer: unknown, followUps: unknown) => ({
  v: 1,
  kind: "report",
  lessonId,
  dialog,
  transfer,
  followUps,
});
