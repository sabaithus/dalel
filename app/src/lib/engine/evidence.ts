import type { Criterion, RawAssessment, Status, Turn, Verdicts } from "./types";

const RANK: Record<Status, number> = { missing: 0, partial: 1, met: 2 };

/** Уникальные ID в порядке реплик диалога (t2 < t10). */
const byTurnOrder = (ids: string[]) => [...new Set(ids)].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));

/**
 * Проверяет ответ модели против неизменяемой расшифровки:
 * - учитываются только критерии урока (чужие ID игнорируются);
 * - доказательство — только ID существующей реплики УЧЕНИКА;
 * - met/partial без валидных доказательств понижается до missing.
 */
export function validateAssessment(
  raw: RawAssessment,
  criteria: Criterion[],
  transcript: Turn[],
): Verdicts {
  const studentIds = new Set(transcript.filter((t) => t.role === "student").map((t) => t.id));
  const out: Verdicts = {};
  for (const c of criteria) {
    const r = raw.criteria.find((x) => x.id === c.id);
    if (!r) {
      out[c.id] = { status: "missing", evidence: [], counterEvidence: [] };
      continue;
    }
    const keep = (ids: string[]) => byTurnOrder(ids.filter((id) => studentIds.has(id)));
    const evidence = keep(r.evidence);
    const status: Status = r.status !== "missing" && evidence.length === 0 ? "missing" : r.status;
    out[c.id] = {
      status,
      evidence: status === "missing" ? [] : evidence,
      counterEvidence: keep(r.counterEvidence ?? []).filter((id) => !evidence.includes(id)),
    };
  }
  return out;
}

const union = (a: string[], b: string[]) => byTurnOrder([...a, ...b]);

/**
 * Монотонное слияние: подтверждённое ранее не теряется (для выбора хода новичка),
 * но противоречащие реплики копятся всегда — отчёт покажет учителю обе стороны.
 */
export function mergeVerdicts(prev: Verdicts, next: Verdicts): Verdicts {
  const out: Verdicts = { ...prev };
  for (const [id, v] of Object.entries(next)) {
    const p = prev[id];
    if (!p) {
      out[id] = v;
      continue;
    }
    const counterEvidence = union(p.counterEvidence, v.counterEvidence);
    if (RANK[v.status] > RANK[p.status]) out[id] = { ...v, counterEvidence };
    else if (RANK[v.status] === RANK[p.status] && v.status !== "missing")
      out[id] = { status: v.status, evidence: union(p.evidence, v.evidence), counterEvidence };
    else out[id] = { ...p, counterEvidence };
  }
  return out;
}

export function emptyVerdicts(criteria: Criterion[]): Verdicts {
  return Object.fromEntries(criteria.map((c) => [c.id, { status: "missing" as Status, evidence: [], counterEvidence: [] }]));
}
