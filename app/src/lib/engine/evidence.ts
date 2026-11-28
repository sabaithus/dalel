import type { Criterion, RawAssessment, Status, Turn, Verdicts } from "./types";

const RANK: Record<Status, number> = { missing: 0, partial: 1, met: 2 };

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
      out[c.id] = { status: "missing", evidence: [] };
      continue;
    }
    const evidence = [...new Set(r.evidence.filter((id) => studentIds.has(id)))];
    const status: Status = r.status !== "missing" && evidence.length === 0 ? "missing" : r.status;
    out[c.id] = { status, evidence: status === "missing" ? [] : evidence };
  }
  return out;
}

/** Монотонное слияние: подтверждённое ранее не теряется. */
export function mergeVerdicts(prev: Verdicts, next: Verdicts): Verdicts {
  const out: Verdicts = { ...prev };
  for (const [id, v] of Object.entries(next)) {
    const p = prev[id];
    if (!p || RANK[v.status] > RANK[p.status]) out[id] = v;
    else if (RANK[v.status] === RANK[p.status] && v.status !== "missing")
      out[id] = { status: v.status, evidence: [...new Set([...p.evidence, ...v.evidence])] };
  }
  return out;
}

export function emptyVerdicts(criteria: Criterion[]): Verdicts {
  return Object.fromEntries(criteria.map((c) => [c.id, { status: "missing" as Status, evidence: [] }]));
}
