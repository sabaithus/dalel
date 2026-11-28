"use client";

import { isEffectivelyMet } from "@/lib/engine/moves";
import type { Lesson, Verdicts } from "@/lib/engine/types";

/**
 * Лист доказательств — как бланк ЕНТ. Во время разговора он «слепой»: текст критериев
 * был бы готовой подсказкой, поэтому видны только номера и закрашенные кружки.
 * После разговора смысл раскрывается.
 */
export default function EvidenceSheet({ lesson, verdicts, reveal }: { lesson: Lesson; verdicts: Verdicts; reveal: boolean }) {
  const proven = lesson.criteria.filter((c) => isEffectivelyMet(verdicts[c.id])).length;
  return (
    <div className="border-b-2 border-ink px-4 py-3 sm:px-5">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold">Лист доказательств</p>
        <p className="text-sm text-muted">
          <span className="font-display font-bold text-ink">{proven}</span> из {lesson.criteria.length} проверено кодом
        </p>
      </div>
      <ul className={reveal ? "mt-2 space-y-1.5" : "mt-2 flex flex-wrap gap-x-5 gap-y-2"}>
        {lesson.criteria.map((c, i) => {
          const v = verdicts[c.id];
          const met = isEffectivelyMet(v);
          const partial = !met && v?.status === "partial";
          const clash = (v?.counterEvidence.length ?? 0) > 0 && !met;
          return (
            <li key={c.id} className="flex items-center gap-2.5 text-sm">
              <span
                key={met ? "met" : "open"}
                aria-hidden="true"
                className={`inline-block h-5 w-5 flex-none rounded-full border-2 ${
                  met ? "stamp border-ink bg-ink" : clash ? "border-clash" : partial ? "border-ink p-[3px]" : "border-ink"
                }`}
              >
                {partial && <i className="block h-full w-full rounded-full bg-ink/35" />}
              </span>
              <span className={met ? "" : "text-muted"}>
                {reveal ? c.text : `Доказательство ${i + 1}`}
                {met && v && <span className="ml-1.5 font-semibold text-sky-deep">{v.evidence.at(-1)}</span>}
                <span className="sr-only">{met ? " — доказано" : partial ? " — частично" : " — не доказано"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
