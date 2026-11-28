import { z } from "zod";

const TurnSchema = z.object({ id: z.string().regex(/^[tx]\d+$/), role: z.enum(["novice", "student"]), text: z.string().max(2000) });
const VerdictSchema = z.object({
  status: z.enum(["met", "partial", "missing"]),
  evidence: z.array(z.string()),
  counterEvidence: z.array(z.string()),
});
export const DialogStateSchema = z.object({
  turns: z.array(TurnSchema).min(1).max(20),
  verdicts: z.record(z.string(), VerdictSchema),
  closed: z.boolean(),
  lastMove: z.string().nullable(),
});
export const TransferSchema = z.object({
  answers: z.array(z.object({ id: z.string(), label: z.string(), input: z.string(), ok: z.boolean(), key: z.string() })),
  verdicts: z.record(z.string(), VerdictSchema),
  followUps: z.record(z.string(), z.string()),
  explanationTurn: TurnSchema,
});
