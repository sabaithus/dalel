import { z } from "zod";
import { DialogStateSchema } from "@/lib/api-schemas";
import { getLesson } from "@/lib/content";
import { runTransfer } from "@/lib/engine/orchestrate";
import { getSecret, reportPayload, sign, statePayload, verify } from "@/lib/integrity";
import { getProvider } from "@/lib/llm/gemini";
import { checkBudget, clientIp } from "@/lib/ratelimit";

const Body = z.object({
  lessonId: z.string(),
  state: DialogStateSchema,
  token: z.string(),
  followUps: z.record(z.string(), z.string()).default({}),
  inputs: z.record(z.string(), z.string().max(40)),
  explanation: z.string().max(1500),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Неверный запрос" }, { status: 400 });
  const { lessonId, state, token, followUps, inputs, explanation } = parsed.data;
  const lesson = getLesson(lessonId);
  if (!lesson) return Response.json({ error: "Урок не найден" }, { status: 404 });

  const limited = checkBudget(clientIp(req));
  if (limited) return Response.json({ error: limited }, { status: 429 });

  const secret = getSecret();
  if (!verify(statePayload(lessonId, state), token, secret) || !state.closed)
    return Response.json({ error: "Разговор не завершён или изменён вне Дәлел" }, { status: 409 });

  try {
    const transfer = await runTransfer(getProvider(), lesson, inputs, explanation);
    const allFollowUps = { ...followUps, ...transfer.followUps };
    // Подписываем отчёт целиком: диалог + задача + подсказки преподавателю
    const reportToken = sign(reportPayload(lessonId, state, transfer, allFollowUps), secret);
    return Response.json({ transfer, followUps: allFollowUps, reportToken });
  } catch (e) {
    console.error("transfer failed:", (e instanceof Error ? e.message : "").slice(0, 200));
    return Response.json({ error: "ИИ сейчас недоступен, попробуй ещё раз" }, { status: 503 });
  }
}
