import { z } from "zod";
import { getLesson } from "@/lib/content";
import { getProvider } from "@/lib/llm/gemini";
import { runTurn } from "@/lib/engine/orchestrate";

export const runtime = "nodejs";

const TurnSchema = z.object({ id: z.string().regex(/^t\d+$/), role: z.enum(["novice", "student"]), text: z.string().max(2000) });
const VerdictSchema = z.object({
  status: z.enum(["met", "partial", "missing"]),
  evidence: z.array(z.string()),
  counterEvidence: z.array(z.string()),
});
const Body = z.object({
  lessonId: z.string(),
  state: z.object({
    turns: z.array(TurnSchema).min(1).max(20),
    verdicts: z.record(z.string(), VerdictSchema),
    closed: z.boolean(),
    lastMove: z.string().nullable(),
  }),
  text: z.string().min(1).max(1500),
  strict: z.boolean().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Неверный запрос" }, { status: 400 });
  const { lessonId, state, text, strict } = parsed.data;
  const lesson = getLesson(lessonId);
  if (!lesson) return Response.json({ error: "Урок не найден" }, { status: 404 });
  try {
    return Response.json(await runTurn(getProvider(), lesson, state, text, { strict }));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Ошибка";
    // без текста реплик в логах — приватность
    console.error("turn failed:", msg.slice(0, 200));
    return Response.json({ error: "ИИ сейчас недоступен, попробуй ещё раз" }, { status: 503 });
  }
}
