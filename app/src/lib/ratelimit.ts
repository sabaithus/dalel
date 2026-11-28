/**
 * Защита бюджета (платный ключ, $10 на всё): лимит запросов к ИИ на посетителя и общий предохранитель.
 * Счётчики в памяти инстанса — это не точный глобальный учёт, но отсекает спам и случайные циклы.
 */
const PER_IP = { limit: 20, windowMs: 10 * 60_000 };
const GLOBAL = { limit: 300, windowMs: 60 * 60_000 };

const hits = new Map<string, number[]>();
let global: number[] = [];

function prune(list: number[], windowMs: number, now: number) {
  return list.filter((t) => now - t < windowMs);
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

/** null — можно; строка — причина отказа для пользователя. */
export function checkBudget(ip: string, now = Date.now()): string | null {
  global = prune(global, GLOBAL.windowMs, now);
  if (global.length >= GLOBAL.limit) return "Сейчас слишком много запросов к Боте. Попробуй через несколько минут.";
  const mine = prune(hits.get(ip) ?? [], PER_IP.windowMs, now);
  if (mine.length >= PER_IP.limit) return "Ты отправил много запросов подряд. Передохни пару минут и продолжай.";
  mine.push(now);
  global.push(now);
  hits.set(ip, mine);
  if (hits.size > 5000) hits.clear(); // не даём карте расти бесконечно
  return null;
}
