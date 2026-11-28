import { z } from "zod";
import type { LLMProvider } from "../llm/gemini";
import { scrub } from "../privacy/scrub";
import { checkAnswer } from "./answers";
import { mergeVerdicts, validateAssessment } from "./evidence";
import { findForbidden, selectMove } from "./moves";
import { ASSESS_SYSTEM, assessSchema, assessUser, speakSchema, speakSystem, speakUser } from "./prompts";
import { DEFAULT_CLOSING, appendTurn, shouldClose, type DialogState } from "./session";
import { RawAssessmentSchema, type Criterion, type Lesson, type Turn, type Verdicts } from "./types";

const FollowUpSchema = z.object({ criteria: z.array(z.object({ id: z.string(), followUp: z.string().default("") })) });

export interface StepTrace {
  /** Ровно то, что ушло в модель (обезличенная расшифровка) — для «Показать, что видит ИИ». */
  sentToModel: Turn[];
  noviceSource: "llm" | "template" | "closing";
  blocked: string[]; // какие запрещённые подсказки были пойманы в реплике модели
}

export interface TurnResult {
  state: DialogState;
  followUps: Record<string, string>;
  trace: StepTrace;
}

const scrubTurns = (turns: Turn[]): Turn[] => turns.map((t) => ({ ...t, text: scrub(t.text) }));

export async function assess(
  llm: LLMProvider,
  criteria: Criterion[],
  transcript: Turn[],
  context: string,
): Promise<{ verdicts: Verdicts; followUps: Record<string, string> }> {
  const raw = await llm.json({
    system: ASSESS_SYSTEM,
    user: assessUser(criteria, transcript, context),
    schema: assessSchema(criteria),
    temperature: 0,
  });
  const parsed = RawAssessmentSchema.parse(raw);
  const fu = FollowUpSchema.safeParse(raw);
  const followUps = fu.success ? Object.fromEntries(fu.data.criteria.map((c) => [c.id, c.followUp])) : {};
  return { verdicts: validateAssessment(parsed, criteria, transcript), followUps };
}

/** Один ход диалога: ученик сказал → код решает → модель формулирует. */
export async function runTurn(
  llm: LLMProvider,
  lesson: Lesson,
  prev: DialogState,
  studentText: string,
  opts: { strict?: boolean } = {},
): Promise<TurnResult> {
  if (prev.closed) throw new Error("Диалог уже закрыт");
  const text = studentText.trim().slice(0, 1500);
  if (!text) throw new Error("Пустая реплика");

  const turns = appendTurn(prev.turns, "student", text);
  const sentToModel = scrubTurns(turns);

  const { verdicts: fresh, followUps } = await assess(
    llm,
    lesson.criteria,
    sentToModel,
    `Диалог: ученик объясняет новичку тему «${lesson.title}».`,
  );
  const verdicts = mergeVerdicts(prev.verdicts, fresh);
  const move = selectMove(lesson, verdicts);
  const closing = shouldClose(move.id, turns);

  let reply = move.template;
  let noviceSource: StepTrace["noviceSource"] = "template";
  let blocked: string[] = [];

  if (closing && move.id !== "concede") {
    reply = lesson.novice.closing ?? DEFAULT_CLOSING;
    noviceSource = "closing";
  } else if (!opts.strict) {
    try {
      const out = z.object({ reply: z.string().min(1) }).parse(
        await llm.json({ system: speakSystem(lesson, move), user: speakUser(sentToModel), schema: speakSchema, temperature: 0.7 }),
      );
      blocked = findForbidden(out.reply, lesson.forbidden);
      if (blocked.length === 0 && out.reply.length <= 400) {
        reply = out.reply.trim();
        noviceSource = "llm";
      }
    } catch {
      // модель недоступна или вернула мусор — остаётся проверенный шаблон
    }
  }

  return {
    state: { turns: appendTurn(turns, "novice", reply), verdicts, closed: closing, lastMove: move.id },
    followUps,
    trace: { sentToModel, noviceSource, blocked },
  };
}

export interface TransferResult {
  answers: { id: string; label: string; input: string; ok: boolean; key: string }[];
  verdicts: Verdicts;
  followUps: Record<string, string>;
  explanationTurn: Turn;
}

/** Самостоятельная карточка: числа проверяет код, объяснение сопоставляет модель с критериями. */
export async function runTransfer(
  llm: LLMProvider,
  lesson: Lesson,
  inputs: Record<string, string>,
  explanation: string,
): Promise<TransferResult> {
  const answers = lesson.transfer.answers.map((a) => {
    const input = (inputs[a.id] ?? "").slice(0, 40);
    return { id: a.id, label: a.label, input, key: a.key, ok: checkAnswer(input, a.key).ok };
  });
  const explanationTurn: Turn = { id: "x1", role: "student", text: explanation.trim().slice(0, 1500) };
  const empty = Object.fromEntries(
    lesson.transfer.explanationCriteria.map((c) => [c.id, { status: "missing" as const, evidence: [], counterEvidence: [] }]),
  );
  if (!explanationTurn.text) return { answers, verdicts: empty, followUps: {}, explanationTurn };
  const { verdicts, followUps } = await assess(
    llm,
    lesson.transfer.explanationCriteria,
    [{ ...explanationTurn, text: scrub(explanationTurn.text) }],
    `Задача: ${lesson.transfer.prompt} Ученик объясняет свои ответы.`,
  );
  return { answers, verdicts, followUps, explanationTurn };
}
