"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { TransferResult, TurnResult } from "@/lib/engine/orchestrate";
import { MAX_STUDENT_TURNS, startDialog, studentTurnCount, type DialogState } from "@/lib/engine/session";
import type { Lesson, Turn } from "@/lib/engine/types";
import { MODE_LABEL, newId, saveSession, type AiMode } from "@/lib/store";

type Phase = "intro" | "dialog" | "transfer";

async function post<T>(url: string, body: unknown, retry = 1): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (r.status === 503 && retry > 0) {
    // бесплатный уровень иногда отвечает перегрузкой — один тихий повтор
    await new Promise((res) => setTimeout(res, 1500));
    return post<T>(url, body, retry - 1);
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Что-то пошло не так");
  return j as T;
}

export default function StudentFlow({ lesson, mode }: { lesson: Lesson; mode: AiMode }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("intro");
  const [alias, setAlias] = useState("");
  const [dialog, setDialog] = useState<DialogState>(() => startDialog(lesson));
  const [followUps, setFollowUps] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<Turn[] | null>(null);
  const [showAi, setShowAi] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [explanation, setExplanation] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [dialog.turns.length, busy]);

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await post<TurnResult>("/api/turn", { lessonId: lesson.id, state: dialog, text });
      setDialog(r.state);
      setFollowUps((f) => ({ ...f, ...Object.fromEntries(Object.entries(r.followUps).filter(([, v]) => v)) }));
      setSent(r.trace.sentToModel);
      setDraft("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }

  async function submitTransfer() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const t = await post<TransferResult>("/api/transfer", { lessonId: lesson.id, inputs, explanation });
      const id = newId();
      saveSession({
        id,
        lessonId: lesson.id,
        mode,
        alias: alias.trim() || "Без имени",
        createdAt: new Date().toISOString(),
        dialog,
        followUps: { ...followUps, ...t.followUps },
        transfer: t,
        teacher: {},
      });
      router.push(`/report/${id}?view=student`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
      setBusy(false);
    }
  }

  const n = studentTurnCount(dialog.turns);

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-4">
        <h1 className="font-serif text-2xl font-bold">{lesson.title}</h1>
        <span className="text-sm text-muted">Режим задания: {MODE_LABEL[mode]}</span>
      </header>

      {phase === "intro" && (
        <section className="mt-8 space-y-5 leading-relaxed">
          <p className="font-serif text-xl">
            Сейчас ты будешь объяснять тему ИИ-новичку по имени {lesson.novice.name}. Он ошибается. Твоя задача — не
            дать ему ответ, а помочь ему понять.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>{lesson.novice.name} — это ИИ. Он задаёт вопросы, но сам ответа не подскажет.</li>
            <li>После разговора будет одна задача, которую ты решаешь сам, без ИИ.</li>
            <li>Преподаватель увидит твои реплики и ответы. Оценку ставит преподаватель, а не ИИ.</li>
            <li>
              Перед отправкой в модель из текста удаляются почта, телефоны, ИИН, ссылки и ники. Имена в свободном
              тексте не распознаются — не пиши своё имя и личные данные.
            </li>
          </ul>
          <label className="block">
            <span className="text-sm text-muted">Псевдоним для преподавателя (в ИИ не отправляется)</span>
            <input
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              maxLength={40}
              placeholder="Например: студент 3"
              className="mt-1 w-full rounded-md border border-line bg-card px-3 py-2"
            />
          </label>
          <button onClick={() => setPhase("dialog")} className="rounded-md bg-accent px-6 py-3 font-bold text-white hover:opacity-90">
            Начать разговор
          </button>
        </section>
      )}

      {phase !== "intro" && (
        <section className="mt-6" aria-live="polite">
          <ol className="space-y-4">
            {dialog.turns.map((t) => (
              <li key={t.id} className={t.role === "student" ? "flex justify-end" : "flex"}>
                <div
                  className={
                    t.role === "student"
                      ? "max-w-[85%] rounded-lg bg-ink px-4 py-3 text-paper"
                      : "max-w-[85%] rounded-lg border border-line bg-card px-4 py-3"
                  }
                >
                  <div className="mb-1 text-xs opacity-70">{t.role === "student" ? "Ты" : lesson.novice.name}</div>
                  <p className="whitespace-pre-wrap leading-relaxed">{t.text}</p>
                </div>
              </li>
            ))}
            {busy && phase === "dialog" && (
              <li className="text-sm text-muted">{lesson.novice.name} думает…</li>
            )}
          </ol>
          <div ref={endRef} />

          {phase === "dialog" && !dialog.closed && (
            <div className="mt-6">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={3}
                maxLength={1500}
                disabled={busy}
                placeholder="Объясни, в чём он ошибается и почему"
                className="w-full rounded-md border border-line bg-card px-3 py-2 leading-relaxed"
                aria-label="Твоя реплика"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-sm text-muted">
                  Реплика {Math.min(n + 1, MAX_STUDENT_TURNS)} из {MAX_STUDENT_TURNS} · Enter — отправить
                </span>
                <button
                  onClick={send}
                  disabled={busy || !draft.trim()}
                  className="rounded-md bg-accent px-5 py-2 font-bold text-white disabled:opacity-40"
                >
                  Отправить
                </button>
              </div>
            </div>
          )}

          {phase === "dialog" && dialog.closed && (
            <div className="mt-8 border-t border-line pt-6">
              <p>Разговор закончен. Дальше — одна задача, которую ты решаешь сам. ИИ на этом шаге не участвует.</p>
              <button onClick={() => setPhase("transfer")} className="mt-4 rounded-md bg-accent px-6 py-3 font-bold text-white hover:opacity-90">
                К задаче
              </button>
            </div>
          )}

          {sent && (
            <div className="mt-6">
              <button onClick={() => setShowAi((v) => !v)} aria-expanded={showAi} className="text-sm underline underline-offset-4">
                {showAi ? "Скрыть" : "Показать"}, что видит ИИ
              </button>
              {showAi && (
                <div className="mt-2 rounded-md border border-line bg-card p-3 text-sm">
                  <p className="mb-2 text-muted">Ровно этот текст ушёл в модель в последнем запросе (после обезличивания). Псевдоним не отправляется.</p>
                  <ol className="space-y-1">
                    {sent.map((t) => (
                      <li key={t.id}>
                        <span className="text-muted">{t.id} · {t.role === "student" ? "Ученик" : "Новичок"}:</span> {t.text}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {phase === "transfer" && (
        <section className="mt-10 rounded-lg border border-ink/20 bg-card p-6">
          <h2 className="font-serif text-xl font-bold">Задача без подсказок</h2>
          <p className="mt-3 leading-relaxed">{lesson.transfer.prompt}</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {lesson.transfer.answers.map((a) => (
              <label key={a.id} className="block">
                <span className="text-sm">{a.label}</span>
                <input
                  value={inputs[a.id] ?? ""}
                  onChange={(e) => setInputs((s) => ({ ...s, [a.id]: e.target.value }))}
                  maxLength={20}
                  inputMode="decimal"
                  placeholder="дробь, десятичная или %"
                  className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2"
                />
              </label>
            ))}
          </div>
          <label className="mt-5 block">
            <span className="text-sm">{lesson.transfer.explanationPrompt}</span>
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              rows={4}
              maxLength={1500}
              className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 leading-relaxed"
            />
          </label>
          <button
            onClick={submitTransfer}
            disabled={busy || lesson.transfer.answers.some((a) => !(inputs[a.id] ?? "").trim())}
            className="mt-5 rounded-md bg-accent px-6 py-3 font-bold text-white disabled:opacity-40"
          >
            {busy ? "Сохраняю…" : "Готово — показать мою карту"}
          </button>
        </section>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-warn-soft px-4 py-3 text-warn">
          {error}. Твой текст не потерян — попробуй отправить ещё раз.
        </p>
      )}
    </main>
  );
}
