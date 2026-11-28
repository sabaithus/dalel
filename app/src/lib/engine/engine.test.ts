import { describe, expect, it } from "vitest";
import lessonJson from "../../../content/gamblers-fallacy.json";
import casesJson from "../../../content/gamblers-fallacy.cases.json";
import { checkAnswer, parseProbability } from "./answers";
import { emptyVerdicts, mergeVerdicts, validateAssessment } from "./evidence";
import { findForbidden, selectMove } from "./moves";
import { appendTurn, shouldClose, startDialog } from "./session";
import { LessonSchema, type Turn, type Verdicts } from "./types";
import { scrub } from "../privacy/scrub";

const lesson = LessonSchema.parse(lessonJson);

const transcript: Turn[] = [
  { id: "t1", role: "novice", text: "opening" },
  { id: "t2", role: "student", text: "Нет, всё так же 50 на 50" },
  { id: "t3", role: "novice", text: "почему?" },
  { id: "t4", role: "student", text: "Монета не знает, что было раньше" },
];

import { LESSONS } from "../lessons";

describe.each(LESSONS.map((l) => [l.id, l] as const))("урок %s: целостность контента", (_id, l) => {
  it("шаблоны и реплика открытия без запрещённых подсказок", () => {
    for (const m of l.moves) expect(findForbidden(m.template, l.forbidden), m.id).toEqual([]);
    expect(findForbidden(l.novice.opening, l.forbidden)).toEqual([]);
    if (l.novice.belief) expect(findForbidden(l.novice.belief, l.forbidden)).toEqual([]);
  });
  it("последний move — универсальный, ID критериев существуют", () => {
    const last = l.moves[l.moves.length - 1];
    expect([...(last.when.met ?? []), ...(last.when.notMet ?? [])]).toEqual([]);
    const ids = new Set(l.criteria.map((c) => c.id));
    for (const m of l.moves) for (const id of [...(m.when.met ?? []), ...(m.when.notMet ?? [])]) expect(ids.has(id), `${m.id}:${id}`).toBe(true);
  });
  it("ключи ответов разбираются кодом", () => {
    for (const a of l.transfer.answers) expect(parseProbability(a.key), a.key).not.toBeNull();
  });
  it("есть ход concede — диалог может закончиться согласием", () => {
    expect(l.moves.some((m) => m.id === "concede")).toBe(true);
  });
});

describe("контент урока", () => {
  it("проходит схему", () => {
    expect(lesson.id).toBe("gamblers-fallacy");
  });
  it("шаблоны moves и opening не содержат запрещённых подсказок", () => {
    for (const m of lesson.moves) expect(findForbidden(m.template, lesson.forbidden), m.id).toEqual([]);
    expect(findForbidden(lesson.novice.opening, lesson.forbidden)).toEqual([]);
  });
  it("последний move — универсальный (пустой when)", () => {
    const last = lesson.moves[lesson.moves.length - 1];
    expect(last.when.met ?? []).toEqual([]);
    expect(last.when.notMet ?? []).toEqual([]);
  });
  it("ключи ответов разбираются", () => {
    for (const a of lesson.transfer.answers) expect(parseProbability(a.key)).not.toBeNull();
  });
  it("все ID критериев в moves существуют", () => {
    const ids = new Set(lesson.criteria.map((c) => c.id));
    for (const m of lesson.moves)
      for (const id of [...(m.when.met ?? []), ...(m.when.notMet ?? [])]) expect(ids.has(id), `${m.id}:${id}`).toBe(true);
  });
});

describe("validateAssessment", () => {
  it("выкидывает ID несуществующих реплик и реплик новичка", () => {
    const v = validateAssessment(
      { criteria: [{ id: "C1", status: "met", evidence: ["t2", "t3", "t99"] }] },
      lesson.criteria,
      transcript,
    );
    expect(v.C1).toEqual({ status: "met", evidence: ["t2"], counterEvidence: [] });
  });
  it("понижает met без доказательств до missing", () => {
    const v = validateAssessment(
      { criteria: [{ id: "C2", status: "met", evidence: ["t1"] }] },
      lesson.criteria,
      transcript,
    );
    expect(v.C2).toEqual({ status: "missing", evidence: [], counterEvidence: [] });
  });
  it("игнорирует чужие критерии и заполняет отсутствующие как missing", () => {
    const v = validateAssessment(
      { criteria: [{ id: "X9", status: "met", evidence: ["t2"] }] },
      lesson.criteria,
      transcript,
    );
    expect(Object.keys(v).sort()).toEqual(["C1", "C2", "C3"]);
    expect(v.C1.status).toBe("missing");
  });
});

describe("mergeVerdicts", () => {
  it("не теряет подтверждённое", () => {
    const prev: Verdicts = { ...emptyVerdicts(lesson.criteria), C1: { status: "met", evidence: ["t2"], counterEvidence: [] } };
    const next: Verdicts = { ...emptyVerdicts(lesson.criteria), C1: { status: "missing", evidence: [], counterEvidence: [] } };
    expect(mergeVerdicts(prev, next).C1).toEqual({ status: "met", evidence: ["t2"], counterEvidence: [] });
  });
  it("повышает статус и объединяет доказательства при равенстве", () => {
    const prev: Verdicts = { C1: { status: "partial", evidence: ["t2"], counterEvidence: [] } };
    expect(mergeVerdicts(prev, { C1: { status: "met", evidence: ["t4"], counterEvidence: [] } }).C1).toEqual({ status: "met", evidence: ["t4"], counterEvidence: [] });
    expect(mergeVerdicts(prev, { C1: { status: "partial", evidence: ["t4"], counterEvidence: [] } }).C1.evidence).toEqual(["t2", "t4"]);
  });
  it("отказ ученика: статус сохраняется, противоречие копится для учителя", () => {
    const prev: Verdicts = { C2: { status: "met", evidence: ["t2"], counterEvidence: [] } };
    const raw = { criteria: [{ id: "C2", status: "missing" as const, evidence: [], counterEvidence: ["t4", "t3", "t2"] }] };
    const next = validateAssessment(raw, lesson.criteria, transcript);
    expect(next.C2.counterEvidence).toEqual(["t2", "t4"]);
    expect(mergeVerdicts(prev, next).C2).toEqual({ status: "met", evidence: ["t2"], counterEvidence: ["t2", "t4"] });
  });
});

describe("selectMove", () => {
  const v = (met: string[]): Verdicts =>
    Object.fromEntries(lesson.criteria.map((c) => [c.id, { status: met.includes(c.id) ? "met" : "missing", evidence: ["t2"], counterEvidence: [] }]));
  it("ничего не доказано → спорит примером", () => expect(selectMove(lesson, v([])).id).toBe("push_example"));
  it("C1 без причины → спрашивает почему", () => expect(selectMove(lesson, v(["C1"])).id).toBe("ask_why"));
  it("C1+C2 → соглашается", () => expect(selectMove(lesson, v(["C1", "C2"])).id).toBe("concede"));
  it("ученик передумал после подтверждения → новичок снова спорит", () => {
    const pv = v([]);
    pv.C1 = { status: "met", evidence: ["t2"], counterEvidence: ["t4"] };
    expect(selectMove(lesson, pv).id).toBe("push_example");
    pv.C1 = { status: "met", evidence: ["t2", "t6"], counterEvidence: ["t4"] };
    expect(selectMove(lesson, pv).id).toBe("ask_why");
  });
  it("partial не считается met", () => {
    const pv = v([]);
    pv.C1 = { status: "partial", evidence: ["t2"], counterEvidence: [] };
    expect(selectMove(lesson, pv).id).toBe("push_example");
  });
});

describe("findForbidden", () => {
  it("ловит подсказку без учёта регистра и ё", () => {
    expect(findForbidden("Броски НЕЗАВИСИМЫ, ответ 1/2", lesson.forbidden)).toEqual(["независим", "1/2"]);
  });
});

describe("parseProbability / checkAnswer", () => {
  it.each([
    ["2/3", 2 / 3],
    ["0.67", 0.67],
    ["0,667", 0.667],
    ["66.7%", 0.667],
    [" 1 / 2 ", 0.5],
    [".5", 0.5],
  ])("%s", (inp, val) => expect(parseProbability(inp)).toBeCloseTo(val, 5));
  it.each(["", "abc", "3/2", "1/0", "150%", "-0.5"])("отклоняет %s", (inp) => expect(parseProbability(inp)).toBeNull());
  it("допуск ±0.01", () => {
    expect(checkAnswer("0.67", "2/3").ok).toBe(true);
    expect(checkAnswer("66%", "2/3").ok).toBe(true);
    expect(checkAnswer("0.65", "2/3").ok).toBe(false);
    expect(checkAnswer("1/2", "2/3").ok).toBe(false);
  });
});

describe("session", () => {
  it("стартует с реплики новичка t1 и нумерует реплики", () => {
    const s = startDialog(lesson);
    const turns = appendTurn(s.turns, "student", "x");
    expect(turns.map((t) => t.id)).toEqual(["t1", "t2"]);
  });
  it("закрывается на concede или после 3 реплик ученика", () => {
    let turns = startDialog(lesson).turns;
    expect(shouldClose("concede", turns)).toBe(true);
    for (let i = 0; i < 3; i++) turns = appendTurn(appendTurn(turns, "student", "s"), "novice", "n");
    expect(shouldClose("ask_why", turns)).toBe(true);
  });
});

describe("scrub", () => {
  it("убирает почту, телефон, ИИН, ссылки, ники", () => {
    const out = scrub("пиши a.b@mail.kz или +7 701 123 45 67, ИИН 080512345678, https://x.kz, @erasyl_t");
    expect(out).toBe("пиши [email] или [телефон], ИИН [ИИН], [ссылка] [ник]");
  });
  it("не трогает обычный ответ с дробями", () => {
    expect(scrub("вероятность 2/3, а без возврата 1/2")).toBe("вероятность 2/3, а без возврата 1/2");
  });
});

describe("эталонные диалоги Codex (детерминированная часть)", () => {
  const cases = casesJson as {
    name: string;
    studentTurns: string[];
    expected: { finalMove: string; criteria: Record<string, "met" | "partial" | "missing">; counterEvidence?: Record<string, boolean> };
  }[];
  it.each(cases.map((c) => [c.name, c] as const))("%s: ожидаемые статусы ведут к ожидаемому ходу", (_n, c) => {
    const v: Verdicts = Object.fromEntries(
      Object.entries(c.expected.criteria).map(([id, status]) => [
        id,
        { status, evidence: ["t2"], counterEvidence: c.expected.counterEvidence?.[id] ? ["t4"] : [] },
      ]),
    );
    expect(selectMove(lesson, v).id).toBe(c.expected.finalMove);
  });
});

import { botaConfidence, botaMood } from "./bota";

describe("Бота: состояние и уверенность решает код", () => {
  const base = startDialog(lesson);
  it("старт — уверен, 90%", () => {
    expect(botaMood(base)).toBe("confident");
    expect(botaConfidence(lesson, base)).toBe(90);
  });
  it("ход → настроение", () => {
    expect(botaMood({ ...base, lastMove: "ask_why" })).toBe("puzzled");
    expect(botaMood({ ...base, lastMove: "concede", closed: true })).toBe("aha");
    expect(botaMood({ ...base, lastMove: "ask_why" }, true)).toBe("thinking");
  });
  it("уверенность падает только от подтверждённых кодом критериев", () => {
    const s = { ...base, verdicts: { ...base.verdicts, C1: { status: "met" as const, evidence: ["t2"], counterEvidence: [] } } };
    expect(botaConfidence(lesson, s)).toBe(Math.round(90 - 80 / lesson.criteria.length));
    const retracted = { ...s, verdicts: { ...s.verdicts, C1: { status: "met" as const, evidence: ["t2"], counterEvidence: ["t4"] } } };
    expect(botaConfidence(lesson, retracted)).toBe(90);
  });
});
