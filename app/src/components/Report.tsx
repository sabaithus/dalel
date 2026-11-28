"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getLessonClient } from "@/lib/content-client";
import type { Criterion, Turn, Verdict } from "@/lib/engine/types";
import { scrub } from "@/lib/privacy/scrub";
import { MODE_LABEL, getSession, saveSession, type SavedSession } from "@/lib/store";

type View = "student" | "teacher";

const STATUS_TEXT: Record<View, Record<Verdict["status"], string>> = {
  teacher: { met: "Подтверждено репликой", partial: "Частично", missing: "В разговоре не прозвучало" },
  student: { met: "Ты это доказал", partial: "Почти — стоит договорить", missing: "Над этим ещё подумать" },
};
const TRANSFER_MISSING: Record<View, string> = { teacher: "В объяснении не прозвучало", student: "Над этим ещё подумать" };

function StatusMark({ status, view, inTransfer }: { status: Verdict["status"]; view: View; inTransfer?: boolean }) {
  const cls =
    status === "met" ? "bg-accent text-white" : status === "partial" ? "bg-accent-soft text-accent" : "border border-line text-muted";
  const label = inTransfer && status === "missing" ? TRANSFER_MISSING[view] : STATUS_TEXT[view][status];
  return <span className={`inline-block rounded px-2 py-0.5 text-sm ${cls}`}>{label}</span>;
}

function TurnRef({ turn, onJump, tone }: { turn: Turn; onJump: (id: string) => void; tone: "ok" | "warn" }) {
  return (
    <button
      onClick={() => onJump(turn.id)}
      className={`block w-full rounded-md px-3 py-2 text-left leading-relaxed hover:ring-1 hover:ring-ink/20 ${
        tone === "ok" ? "bg-accent-soft" : "bg-warn-soft"
      }`}
    >
      <span className="text-xs text-muted">{turn.id} · открыть в разговоре</span>
      <span className="block">«{turn.text}»</span>
    </button>
  );
}

export default function Report({ id, initialView }: { id: string; initialView: View }) {
  const [s, setS] = useState<SavedSession | null | undefined>(undefined);
  const [view, setView] = useState<View>(initialView);
  const [flash, setFlash] = useState<string | null>(null);
  const [aiView, setAiView] = useState(false);
  const [authentic, setAuthentic] = useState<"checking" | "valid" | "invalid" | "unsigned">("checking");

  useEffect(() => {
    if (!s) return;
    if (!s.reportToken || !s.transfer) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- отчёт до появления подписей
      setAuthentic("unsigned");
      return;
    }
    fetch("/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId: s.lessonId, dialog: s.dialog, transfer: s.transfer, followUps: s.followUps, reportToken: s.reportToken }),
    })
      .then((r) => r.json())
      .then((j) => setAuthentic(j.valid ? "valid" : "invalid"))
      .catch(() => setAuthentic("unsigned"));
  }, [s]);

  // localStorage доступен только после монтирования
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setS(getSession(id));
  }, [id]);

  if (s === undefined) return <main className="p-10 text-muted">Загружаю отчёт…</main>;
  if (s === null)
    return (
      <main className="mx-auto max-w-xl p-10 leading-relaxed">
        <p>Отчёт не найден на этом устройстве. В прототипе сессии хранятся только в браузере, где проходили урок.</p>
        <Link href="/teacher" className="mt-4 inline-block underline">Кабинет преподавателя</Link>
      </main>
    );

  const lesson = getLessonClient(s.lessonId);
  if (!lesson) return <main className="p-10">Урок не найден.</main>;
  const byId = new Map(s.dialog.turns.map((t) => [t.id, t]));
  const turnsOf = (ids: string[]) => ids.map((i) => byId.get(i)).filter((t): t is Turn => !!t);

  function jump(turnId: string) {
    document.getElementById(`turn-${turnId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(null);
    requestAnimationFrame(() => setFlash(turnId));
  }

  function decide(cid: string, d: "agree" | "disagree") {
    if (!s) return;
    const next = { ...s, teacher: { ...s.teacher, [cid]: s.teacher[cid] === d ? undefined : d } };
    saveSession(next);
    setS(next);
  }

  const criterionCard = (c: Criterion, v: Verdict | undefined, evidenceTurns: Turn[], counterTurns: Turn[], inTransfer = false) => (
    <li key={c.id} className="rounded-lg border border-line bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-bold leading-snug">{c.text}</p>
        <StatusMark status={v?.status ?? "missing"} view={view} inTransfer={inTransfer} />
      </div>
      {evidenceTurns.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-muted">{view === "teacher" ? "Реплика студента" : "Твои слова"}</p>
          {evidenceTurns.map((t) => <TurnRef key={t.id} turn={t} onJump={jump} tone="ok" />)}
        </div>
      )}
      {counterTurns.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-warn">{view === "teacher" ? "Позже студент сказал иначе" : "Здесь ты сказал иначе"}</p>
          {counterTurns.map((t) => <TurnRef key={t.id} turn={t} onJump={jump} tone="warn" />)}
        </div>
      )}
      {view === "teacher" && s.followUps[c.id] && v?.status !== "met" && (
        <p className="mt-3 text-sm leading-relaxed">
          <span className="text-muted">Что уточнить (предложение ИИ): </span>
          {s.followUps[c.id]}
        </p>
      )}
      {view === "teacher" && (
        <div className="mt-3 flex gap-2 text-sm">
          <span className="self-center text-muted">Решение преподавателя:</span>
          {(["agree", "disagree"] as const).map((d) => (
            <button
              key={d}
              onClick={() => decide(c.id, d)}
              aria-pressed={s.teacher[c.id] === d}
              className={`rounded border px-3 py-1 ${s.teacher[c.id] === d ? "border-ink bg-ink text-paper" : "border-line"}`}
            >
              {d === "agree" ? "Согласен" : "Не согласен"}
            </button>
          ))}
        </div>
      )}
    </li>
  );

  const t = s.transfer;

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="font-serif text-3xl font-bold">{view === "teacher" ? "Отчёт" : "Моя карта понимания"}</h1>
          <p className="mt-1 text-sm text-muted">
            {lesson.title} · {s.alias} · {new Date(s.createdAt).toLocaleString("ru-RU")} · {MODE_LABEL[s.mode]}
          </p>
          <p
            className={`mt-2 inline-block px-3 py-1 text-sm font-semibold ${
              authentic === "valid" ? "bg-sky-soft text-sky-deep" : authentic === "invalid" ? "bg-clash-soft text-clash" : "text-muted"
            }`}
            role="status"
          >
            {authentic === "valid" && "Подлинность подтверждена сервером: отчёт не изменялся"}
            {authentic === "invalid" && "Внимание: отчёт изменён после выдачи — подпись сервера не совпадает"}
            {authentic === "checking" && "Проверяю подлинность отчёта…"}
            {authentic === "unsigned" && "Отчёт без подписи сервера (создан до проверки подлинности)"}
          </p>
        </div>
        <div role="tablist" className="flex rounded-md border border-line p-0.5 text-sm">
          {(["student", "teacher"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded px-3 py-1.5 ${view === v ? "bg-ink text-paper" : ""}`}
            >
              {v === "student" ? "Вид студента" : "Вид преподавателя"}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-10">
          <section>
            <h2 className="font-serif text-xl font-bold">Объяснение новичку</h2>
            <ul className="mt-4 space-y-3">
              {lesson.criteria.map((c) => {
                const v = s.dialog.verdicts[c.id];
                return criterionCard(c, v, turnsOf(v?.evidence ?? []), turnsOf(v?.counterEvidence ?? []));
              })}
            </ul>
          </section>

          {t && (
            <section>
              <h2 className="font-serif text-xl font-bold">Задача без подсказок</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{lesson.transfer.prompt}</p>
              <table className="mt-4 w-full border-collapse text-left">
                <thead className="text-sm text-muted">
                  <tr>
                    <th className="border-b border-line py-2 font-normal">Условие</th>
                    <th className="border-b border-line py-2 font-normal">Ответ</th>
                    {view === "teacher" && <th className="border-b border-line py-2 font-normal">Ключ</th>}
                    <th className="border-b border-line py-2 font-normal">Проверка кодом</th>
                  </tr>
                </thead>
                <tbody>
                  {t.answers.map((a) => (
                    <tr key={a.id}>
                      <td className="border-b border-line py-2 pr-3">{a.label}</td>
                      <td className="border-b border-line py-2 pr-3 font-bold">{a.input || "—"}</td>
                      {view === "teacher" && <td className="border-b border-line py-2 pr-3">{a.key}</td>}
                      <td className={`border-b border-line py-2 ${a.ok ? "text-accent" : "text-warn"}`}>{a.ok ? "верно" : "неверно"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-4 rounded-md border border-line bg-card px-4 py-3">
                <p className="text-sm text-muted">Объяснение</p>
                <p className="mt-1 leading-relaxed">{t.explanationTurn.text ? `«${t.explanationTurn.text}»` : "Объяснение не дано."}</p>
              </div>
              <ul className="mt-3 space-y-3">
                {lesson.transfer.explanationCriteria.map((c) => {
                  const v = t.verdicts[c.id];
                  return criterionCard(c, v, [], [], true);
                })}
              </ul>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-bold">Разговор целиком</h2>
            <button onClick={() => setAiView((v) => !v)} aria-pressed={aiView} className="text-sm underline underline-offset-4">
              {aiView ? "Показать исходный текст" : "Показать, что видел ИИ"}
            </button>
          </div>
          {aiView && (
            <p className="mt-2 text-sm text-muted">
              Так реплики выглядели для модели: после обезличивания, без псевдонима. Числовые ответы задачи в модель не отправляются.
            </p>
          )}
          <ol className="mt-4 space-y-2 lg:max-h-[75vh] lg:overflow-y-auto pr-1">
            {s.dialog.turns.map((turn) => (
              <li
                key={turn.id + (flash === turn.id ? "-f" : "")}
                id={`turn-${turn.id}`}
                className={`rounded-md px-3 py-2 leading-relaxed ${flash === turn.id ? "turn-flash" : ""}`}
              >
                <span className="text-xs text-muted">
                  {turn.id} · {turn.role === "student" ? (view === "teacher" ? "Студент" : "Ты") : `${lesson.novice.name} (ИИ)`}
                </span>
                <p className={turn.role === "student" ? "font-bold" : ""}>{aiView && turn.role === "student" ? scrub(turn.text) : turn.text}</p>
              </li>
            ))}
          </ol>
        </aside>
      </div>

      <footer className="mt-14 border-t border-line pt-4 text-sm leading-relaxed text-muted">
        Дәлел не определяет авторство и не ищет ИИ-текст. Связь реплики с критерием предлагает модель; числовые ответы и
        существование каждой реплики проверяет код. Итоговое решение — за преподавателем.
      </footer>
    </main>
  );
}
