import { z } from "zod";
import { DialogStateSchema, TransferSchema } from "@/lib/api-schemas";
import { getSecret, reportPayload, verify } from "@/lib/integrity";

const Body = z.object({
  lessonId: z.string(),
  dialog: DialogStateSchema,
  transfer: TransferSchema,
  followUps: z.record(z.string(), z.string()),
  reportToken: z.string(),
});

/** Преподаватель проверяет, что отчёт выдан сервером Дәлел и не изменён (SPEC §9.1). */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ valid: false, reason: "Отчёт повреждён или неполон" });
  const { lessonId, dialog, transfer, followUps, reportToken } = parsed.data;
  const valid = verify(reportPayload(lessonId, dialog, transfer, followUps), reportToken, getSecret());
  return Response.json({ valid, reason: valid ? null : "Содержимое отчёта не совпадает с подписью сервера" });
}
