"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Bota from "@/components/Bota";
import { getLessonClient } from "@/lib/content-client";
import { isEffectivelyMet } from "@/lib/engine/moves";
import type { Criterion, Turn, Verdict } from "@/lib/engine/types";
import { scrub } from "@/lib/privacy/scrub";
import { MODE_LABEL, getSession, saveSession, type SavedSession } from "@/lib/store";

type View = "student" | "teacher";
type Authentic = "checking" | "valid" | "invalid" | "unsigned";

const STATUS_TEXT: Record<View, Record<Verdict["status"], string>> = {
  teacher: { met: "Подтверждено репликой", partial: "Частично", missing: "В разговоре не прозвучало" },
  student: { met: "Ты это доказал", partial: "Почти — стоит договорить", missing: "Над этим ещё подумать" },
};
const TRANSFER_MISSING: Record<View, string> = { teacher: "В объяснении не прозвучало", student: "Над этим ещё подумать" };

const AUTH: Record<Authentic, { title: string; note: string; cls: string }> = {
  valid: {
    title: "Подлинность подтверждена сервером",
    note: "Отчёт выдан Дәлел и не изменялся: подпись HMAC-SHA256 совпадает.",
    cls: "bg-sky text-white",
  },
  invalid: {
    title: "Отчёт изменён после выдачи",
    note: "Подпись сервера не совпадает с содержимым — данные правили в браузере.",
    cls: "bg-clash text-white",
  },
  checking: { title: "Проверяю подлинность…", note: "Сверяю отчёт с подписью сервера.", cls: "bg-line text-ink" },
  unsigned: { title: "Отчёт без подписи", note: "Создан до появления проверки подлинности.", cls: "bg-line text-ink" },
};

function Bubble({ turn, onJump, tone }: { turn: Turn; onJump: (id: string) => void; tone: "ok" | "clash" }) {
  return (
    <button
      onClick={() => onJump(turn.id)}
      className={`block w-full rounded-[20px] rounded-bl-md px-4 py-3 text-left leading-relaxed transition hover:ring-2 hover:ring-ink/15 ${
        tone === "ok" ? "bg-camel-soft" : "bg-clash-soft"
      }`}
    >
      <span className="block text-xs text-ink/55">{turn.id} · открыть в разговоре</span>
      «{turn.text}»
    </button>
  );
}

export default function Report({ id, initialView }: { id: string; initialView: View }) {
  const [s, setS] = useState<SavedSession | null | undefined>(undefined);
  const [view, setView] = useState<View>(initialView);
  const [flash, setFlash] = useState<string | null>(null);
  const [aiView, setAiView] = useState(false);
  const [authentic, setAuthentic] = useState<Authentic>("checking");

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
        <Link href="/teacher" className="mt-4 inline-block font-semibold underline">Кабинет преподавателя</Link>
      </main>
    );

  const lesson = getLessonClient(s.lessonId);
  if (!lesson) return <main className="p-10">Урок не найден.</main>;
  const byId = new Map(s.dialog.turns.map((t) => [t.id, t]));
  const turnsOf = (ids: string[]) => ids.map((i) => byId.get(i)).filter((t): t is Turn => !!t);
  const t = s.transfer;
  const proven = lesson.criteria.filter((c) => isEffectivelyMet(s.dialog.verdicts[c.id])).length;
  const solved = t?.answers.filter((a) => a.ok).length ?? 0;
  const auth = AUTH[authentic];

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

  const row = (c: Criterion, v: Verdict | undefined, evidence: Turn[], counter: Turn[], inTransfer = false) => {
    const status = v?.status ?? "missing";
    const met = inTransfer ? status === "met" : isEffectivelyMet(v);
    const label = inTransfer && status === "missing" ? TRANSFER_MISSING[view] : STATUS_TEXT[view][status];
    return (
      <li key={c.id} className="py-5">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className={`mt-0.5 inline-block h-6 w-6 flex-none rounded-full border-[3px] ${
              met ? "border-ink bg-ink" : counter.length ? "border-clash" : status === "partial" ? "border-ink p-[3px]" : "border-ink"
            }`}
          >
            {!met && status === "partial" && <i className="block h-full w-full rounded-full bg-ink/35" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold leading-snug">{c.text}</p>
            <p className={`mt-1 text-sm font-semibold ${met ? "text-sky-deep" : counter.length ? "text-clash" : "text-muted"}`}>{label}</p>
            {evidence.length > 0 && (
              <div className="mt-3 space-y-2">
                {evidence.map((e) => <Bubble key={e.id} turn={e} onJump={jump} tone="ok" />)}
              </div>
            )}
            {counter.length > 0 && (
              <div className="mt-3 space-y-2">
                <p className="text-sm font-semibold text-clash">{view === "teacher" ? "Позже студент сказал иначе" : "Здесь ты сказал иначе"}</p>
                {counter.map((e) => <Bubble key={e.id} turn={e} onJump={jump} tone="clash" />)}
              </div>
            )}
            {view === "teacher" && s.followUps[c.id] && status !== "met" && (
              <p className="mt-3 rounded-2xl bg-snow px-4 py-3 text-sm leading-relaxed">
                <span className="font-semibold">Что уточнить устно</span> <span className="text-muted">(предложение ИИ)</span>: {s.followUps[c.id]}
              </p>
            )}
            {view === "teacher" && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Решение преподавателя:</span>
                {(["agree", "disagree"] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => decide(c.id, d)}
                    aria-pressed={s.teacher[c.id] === d}
                    className={`rounded-full border-2 px-4 py-1.5 font-semibold transition ${
                      s.teacher[c.id] === d ? "border-ink bg-ink text-snow" : "border-line hover:border-ink"
                    }`}
                  >
                    {d === "agree" ? "Согласен" : "Не согласен"}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="font-display text-xl font-bold tracking-tight">Дәлел</Link>
        <div role="tablist" className="flex rounded-full border-2 border-ink p-1 text-sm font-semibold">
          {(["student", "teacher"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded-full px-4 py-1.5 transition ${view === v ? "bg-ink text-snow" : ""}`}
            >
              {v === "student" ? "Вид студента" : "Вид преподавателя"}
            </button>
          ))}
        </div>
      </header>

      {/* Итог одним взглядом: подлинность + что доказано */}
      <section className="mt-5 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className={`rounded-[28px] p-6 sm:p-7 ${auth.cls}`} role="status">
          <p className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{auth.title}</p>
          <p className="mt-2 leading-relaxed opacity-90">{auth.note}</p>
          <p className="mt-4 text-sm opacity-80">
            {lesson.title} · {s.alias} · {new Date(s.createdAt).toLocaleString("ru-RU")} · {MODE_LABEL[s.mode]}
          </p>
        </div>
        <div className="flex items-center gap-4 rounded-[28px] border-2 border-ink bg-white p-5">
          <div className="h-24 w-24 flex-none sm:h-28 sm:w-28">
            <Bota mood={proven === lesson.criteria.length ? "aha" : proven ? "puzzled" : "confident"} className="h-full w-full" />
          </div>
          <dl className="grid flex-1 grid-cols-2 gap-3">
            <div>
              <dt className="text-sm text-muted">доказано в разговоре</dt>
              <dd className="font-display text-4xl font-extrabold">{proven}<span className="text-xl text-muted"> из {lesson.criteria.length}</span></dd>
            </div>
            <div>
              <dt className="text-sm text-muted">задача без подсказок</dt>
              <dd className="font-display text-4xl font-extrabold">{solved}<span className="text-xl text-muted"> из {t?.answers.length ?? 0}</span></dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-[28px] border-2 border-ink bg-white px-5 py-2 sm:px-7">
            <h2 className="pt-5 font-display text-xl font-bold">{view === "teacher" ? "Лист доказательств" : "Мой лист доказательств"}</h2>
            <ul className="divide-y divide-line">
              {lesson.criteria.map((c) => {
                const v = s.dialog.verdicts[c.id];
                return row(c, v, turnsOf(v?.evidence ?? []), turnsOf(v?.counterEvidence ?? []));
              })}
            </ul>
          </section>

          {t && (
            <section className="rounded-[28px] border-2 border-ink bg-white p-5 sm:p-7">
              <h2 className="font-display text-xl font-bold">Задача без подсказок</h2>
              <p className="mt-2 leading-relaxed text-muted">{lesson.transfer.prompt}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {t.answers.map((a) => (
                  <div key={a.id} className={`rounded-[22px] p-4 ${a.ok ? "bg-sky-soft" : "bg-clash-soft"}`}>
                    <p className="text-sm">{a.label}</p>
                    <p className="mt-1 font-display text-3xl font-extrabold">{a.input || "—"}</p>
                    <p className={`mt-1 text-sm font-semibold ${a.ok ? "text-sky-deep" : "text-clash"}`}>
                      {a.ok ? "верно" : "неверно"} · проверено кодом{view === "teacher" ? ` · ключ ${a.key}` : ""}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-4 rounded-[20px] rounded-bl-md bg-camel-soft px-4 py-3 leading-relaxed">
                {t.explanationTurn.text ? `«${t.explanationTurn.text}»` : "Объяснение не дано."}
              </p>
              <ul className="divide-y divide-line">
                {lesson.transfer.explanationCriteria.map((c) => row(c, t.verdicts[c.id], [], [], true))}
              </ul>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-5 lg:self-start">
          <div className="rounded-[28px] border-2 border-ink bg-white p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold">Разговор целиком</h2>
              <button onClick={() => setAiView((v) => !v)} aria-pressed={aiView} className="text-sm font-semibold underline underline-offset-4">
                {aiView ? "Исходный текст" : "Что видел ИИ"}
              </button>
            </div>
            {aiView && (
              <p className="mt-2 text-sm text-muted">Так реплики выглядели для модели: после обезличивания, без псевдонима.</p>
            )}
            <ol className="mt-4 space-y-3 pr-1 lg:max-h-[70vh] lg:overflow-y-auto">
              {s.dialog.turns.map((turn) => (
                <li
                  key={turn.id + (flash === turn.id ? "-f" : "")}
                  id={`turn-${turn.id}`}
                  className={turn.role === "student" ? "ml-6" : "mr-6"}
                >
                  <div
                    className={`rounded-[20px] px-4 py-3 leading-relaxed ${
                      turn.role === "student" ? "rounded-br-md bg-camel-soft" : "rounded-bl-md bg-sky-soft"
                    } ${flash === turn.id ? "turn-flash ring-2 ring-sky" : ""}`}
                  >
                    <span className="block text-xs text-ink/55">
                      {turn.id} · {turn.role === "student" ? (view === "teacher" ? "студент" : "ты") : "Бота (ИИ)"}
                    </span>
                    {aiView && turn.role === "student" ? scrub(turn.text) : turn.text}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      <footer className="mt-8 text-sm leading-relaxed text-muted">
        Дәлел не определяет авторство и не ищет ИИ-текст. Связь реплики с критерием предлагает модель; числовые ответы и существование каждой
        реплики проверяет код. Итоговое решение — за преподавателем.
      </footer>
    </main>
  );
}
