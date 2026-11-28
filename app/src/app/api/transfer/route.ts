import { z } from "zod";
import { getLesson } from "@/lib/content";
import { getProvider } from "@/lib/llm/gemini";
import { runTransfer } from "@/lib/engine/orchestrate";

export const runtime = "nodejs";

const Body = z.object({
  lessonId: z.string(),
  inputs: z.record(z.string(), z.string().max(40)),
  explanation: z.string().max(1500),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Неверный запрос" }, { status: 400 });
  const { lessonId, inputs, explanation } = parsed.data;
  const lesson = getLesson(lessonId);
  if (!lesson) return Response.json({ error: "Урок не найден" }, { status: 404 });
  try {
    return Response.json(await runTransfer(getProvider(), lesson, inputs, explanation));
  } catch (e) {
    console.error("transfer failed:", (e instanceof Error ? e.message : "").slice(0, 200));
    return Response.json({ error: "ИИ сейчас недоступен, попробуй ещё раз" }, { status: 503 });
  }
}
