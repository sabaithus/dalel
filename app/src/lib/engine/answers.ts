/** Разбирает вероятность: "2/3", "0.67", "0,667", "66.7%", ".5". Возвращает null, если не число в [0,1]. */
export function parseProbability(input: string): number | null {
  const s = input.trim().replace(/\s+/g, "").replace(/,/g, ".");
  let v: number | null = null;
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d+(?:\.\d+)?)%$/))) v = Number(m[1]) / 100;
  else if ((m = s.match(/^(\d+)\/(\d+)$/))) v = Number(m[2]) === 0 ? null : Number(m[1]) / Number(m[2]);
  else if (/^\d*\.?\d+$/.test(s)) v = Number(s);
  return v !== null && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null;
}

export const ANSWER_TOLERANCE = 0.01;

export function checkAnswer(input: string, key: string): { ok: boolean; parsed: number | null } {
  const parsed = parseProbability(input);
  const expected = parseProbability(key);
  if (expected === null) throw new Error(`Неверный ключ ответа в контенте: ${key}`);
  return { ok: parsed !== null && Math.abs(parsed - expected) <= ANSWER_TOLERANCE, parsed };
}
