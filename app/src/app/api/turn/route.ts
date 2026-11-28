import { z } from "zod";
import { DialogStateSchema } from "@/lib/api-schemas";
import { getLesson } from "@/lib/content";
import { runTurn } from "@/lib/engine/orchestrate";
import { startDialog } from "@/lib/engine/session";
import { canonical, getSecret, sign, statePayload, verify } from "@/lib/integrity";
import { getProvider } from "@/lib/llm/gemini";
import { checkBudget, clientIp } from "@/lib/ratelimit";

const Body = z.object({
  lessonId: z.string(),
  state: DialogStateSchema,
  token: z.string().optional(),
  text: z.string().min(1).max(1500),
  strict: z.boolean().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Неверный запрос" }, { status: 400 });
  const { lessonId, state, token, text, strict } = parsed.data;
  const lesson = getLesson(lessonId);
  if (!lesson) return Response.json({ error: "Урок не найден" }, { status: 404 });

  // Состояние принимается только подписанным сервером — или точно стартовым (SPEC §9.1)
  const limited = checkBudget(clientIp(req));
  if (limited) return Response.json({ error: limited }, { status: 429 });

  const secret = getSecret();
  const authentic = token
    ? verify(statePayload(lessonId, state), token, secret)
    : canonical(state) === canonical(startDialog(lesson));
  if (!authentic) return Response.json({ error: "Состояние разговора изменено вне Дәлел — начни урок заново" }, { status: 409 });

  try {
    const result = await runTurn(getProvider(), lesson, state, text, { strict });
    return Response.json({ ...result, token: sign(statePayload(lessonId, result.state), secret) });
  } catch (e) {
    // без текста реплик в логах — приватность
    console.error("turn failed:", (e instanceof Error ? e.message : "").slice(0, 200));
    return Response.json({ error: "ИИ сейчас недоступен, попробуй ещё раз" }, { status: 503 });
  }
}
