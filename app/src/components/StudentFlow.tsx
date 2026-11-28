"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Bota from "@/components/Bota";
import EvidenceSheet from "@/components/EvidenceSheet";
import { MOOD_LABEL, botaConfidence, botaMood } from "@/lib/engine/bota";
import type { TransferResult, TurnResult } from "@/lib/engine/orchestrate";
import { MAX_STUDENT_TURNS, startDialog, studentTurnCount, type DialogState } from "@/lib/engine/session";
import type { Lesson, Turn } from "@/lib/engine/types";
import { MODE_LABEL, newId, saveSession, type AiMode } from "@/lib/store";

type Phase = "dialog" | "transfer";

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
  const [phase, setPhase] = useState<Phase>("dialog");
  const [dialog, setDialog] = useState<DialogState>(() => startDialog(lesson));
  const [followUps, setFollowUps] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<Turn[] | null>(null);
  const [showAi, setShowAi] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [explanation, setExplanation] = useState("");
  const [alias, setAlias] = useState("");
  const [token, setToken] = useState<string | undefined>(undefined); // подпись сервера на текущее состояние
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [dialog.turns.length, busy]);

  const mood = botaMood(dialog, busy && phase === "dialog");
  const confidence = botaConfidence(lesson, dialog);
  const lastNovice = [...dialog.turns].reverse().find((t) => t.role === "novice");
  const n = studentTurnCount(dialog.turns);

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await post<TurnResult & { token: string }>("/api/turn", { lessonId: lesson.id, state: dialog, token, text });
      setDialog(r.state);
      setToken(r.token);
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
      const r = await post<{ transfer: TransferResult; followUps: Record<string, string>; reportToken: string }>("/api/transfer", {
        lessonId: lesson.id,
        state: dialog,
        token,
        followUps,
        inputs,
        explanation,
      });
      const id = newId();
      saveSession({
        id,
        lessonId: lesson.id,
        mode,
        alias: alias.trim() || "Без имени",
        createdAt: new Date().toISOString(),
        dialog,
        followUps: r.followUps,
        transfer: r.transfer,
        reportToken: r.reportToken,
        teacher: {},
      });
      router.push(`/report/${id}?view=student`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <Link href="/" className="font-display text-xl font-bold tracking-tight">
          Дәлел
        </Link>
        <p className="text-sm text-muted">
          {lesson.title} · {MODE_LABEL[mode]}
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[5fr_6fr] lg:gap-6">
        {/* Сцена: Бота, его заблуждение и уверенность — всё это двигает код */}
        <section
          key={mood === "aha" ? "aha" : "stage"}
          className={`relative flex flex-col overflow-hidden rounded-[28px] bg-sky p-5 text-white sm:p-7 ${mood === "aha" ? "stage-aha" : ""}`}
          aria-label="Бота"
        >
          <div key={busy ? "busy" : lastNovice?.id} className="rise bg-white p-4 text-ink sm:p-5">
            <p className="font-display text-lg leading-snug sm:text-xl">
              {busy && phase === "dialog" ? "Хм… дай подумать." : lastNovice?.text}
            </p>
          </div>

          <div className="mx-auto my-4 h-48 w-48 sm:h-64 sm:w-64">
            <Bota mood={mood} />
          </div>

          <div className="mt-auto">
            <div className="flex items-end justify-between gap-3">
              <p className="text-sm text-white/85">Бота {MOOD_LABEL[mood]} · насколько он уверен, что</p>
              <p className="font-display text-4xl font-bold leading-none">{confidence}%</p>
            </div>
            <p
              className={`mt-1 font-display text-xl font-bold leading-tight ${
                confidence <= 20 ? "line-through decoration-camel decoration-4" : ""
              }`}
            >
              {lesson.novice.belief ?? lesson.novice.opening}
            </p>
            <div className="mt-3 h-3 w-full bg-sky-deep/60" aria-hidden="true">
              <div className="h-3 bg-white transition-[width] duration-700 ease-out" style={{ width: `${confidence}%` }} />
            </div>
            <p className="mt-2 text-xs text-white/85">Уверенность снижает код — только когда твоё доказательство проверено.</p>
          </div>
        </section>

        {/* Разговор и лист доказательств */}
        <section className="flex min-h-[70vh] flex-col overflow-hidden rounded-[28px] border-2 border-ink bg-white">
          <EvidenceSheet lesson={lesson} verdicts={dialog.verdicts} reveal={dialog.closed} />

          {phase === "dialog" && (
            <>
              <ol className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5" aria-live="polite">
                {/* последняя реплика Боты уже звучит на сцене — в истории её не дублируем */}
                {dialog.turns.filter((t) => t.id !== lastNovice?.id || dialog.closed).map((t) =>
                  t.role === "student" ? (
                    <li key={t.id} className="rise ml-auto max-w-[88%] bg-ink px-4 py-3 text-snow">
                      <span className="block text-xs text-snow/60">{t.id} · ты</span>
                      <p className="whitespace-pre-wrap leading-relaxed">{t.text}</p>
                    </li>
                  ) : (
                    <li key={t.id} className="rise max-w-[88%] bg-sky-soft px-4 py-3">
                      <span className="block text-xs text-sky-deep">{t.id} · Бота</span>
                      <p className="leading-relaxed">{t.text}</p>
                    </li>
                  ),
                )}
                <li ref={endRef} aria-hidden="true" />
              </ol>

              {!dialog.closed ? (
                <div className="border-t-2 border-ink p-4 sm:p-5">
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
                    placeholder="Объясни Боте по-своему, в чём он ошибается"
                    className="w-full resize-none border-0 bg-transparent text-lg leading-relaxed outline-none placeholder:text-muted"
                    aria-label="Твоё объяснение"
                  />
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5" role="img" aria-label={`Реплика ${Math.min(n + 1, MAX_STUDENT_TURNS)} из ${MAX_STUDENT_TURNS}`}>
                      {Array.from({ length: MAX_STUDENT_TURNS }, (_, i) => (
                        <span key={i} className={`h-2.5 w-7 ${i < n ? "bg-ink" : "bg-line"}`} />
                      ))}
                    </div>
                    <button
                      onClick={send}
                      disabled={busy || !draft.trim()}
                      className="bg-ink px-6 py-3 font-semibold text-snow transition-colors hover:bg-sky-deep disabled:opacity-30"
                    >
                      {busy ? "Бота слушает…" : "Объяснить"}
                    </button>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    Бота — ИИ, ответа он не подскажет. Почта, телефоны, ИИН, ссылки и ники удаляются до отправки в модель; имена — нет, не пиши их.
                    {sent && (
                      <>
                        {" "}
                        <button onClick={() => setShowAi((v) => !v)} aria-expanded={showAi} className="underline underline-offset-2">
                          {showAi ? "Скрыть" : "Показать"}, что видит ИИ
                        </button>
                      </>
                    )}
                  </p>
                  {showAi && sent && (
                    <ol className="mt-2 space-y-1 bg-snow p-3 text-xs">
                      {sent.map((t) => (
                        <li key={t.id}>
                          <span className="text-muted">
                            {t.id} · {t.role === "student" ? "Ученик" : "Новичок"}:
                          </span>{" "}
                          {t.text}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              ) : (
                <div className="border-t-2 border-ink p-5">
                  <p className="leading-relaxed">Разговор закончен. Последний шаг — задача, которую ты решаешь сам. Бота в ней не участвует.</p>
                  <button onClick={() => setPhase("transfer")} className="mt-4 bg-ink px-6 py-3 font-semibold text-snow hover:bg-sky-deep">
                    К задаче без подсказок
                  </button>
                </div>
              )}
            </>
          )}

          {phase === "transfer" && (
            <div className="rise flex-1 p-5 sm:p-6">
              <h2 className="font-display text-2xl font-bold">Теперь сам</h2>
              <p className="mt-3 text-lg leading-relaxed">{lesson.transfer.prompt}</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {lesson.transfer.answers.map((a) => (
                  <label key={a.id} className="block">
                    <span className="text-sm">{a.label}</span>
                    <input
                      value={inputs[a.id] ?? ""}
                      onChange={(e) => setInputs((s) => ({ ...s, [a.id]: e.target.value }))}
                      maxLength={20}
                      inputMode="decimal"
                      placeholder="дробь, 0,5 или %"
                      className="mt-1 w-full border-2 border-ink bg-white px-3 py-3 font-display text-2xl outline-none placeholder:text-base placeholder:text-muted focus:border-sky"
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
                  className="mt-1 w-full border-2 border-ink px-3 py-2 leading-relaxed outline-none focus:border-sky"
                />
              </label>
              <label className="mt-4 block">
                <span className="text-sm text-muted">Как подписать отчёт для преподавателя — псевдоним, в ИИ не отправляется</span>
                <input
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  maxLength={40}
                  placeholder="Студент 3"
                  className="mt-1 w-full border-b-2 border-ink bg-transparent px-1 py-2 outline-none focus:border-sky"
                />
              </label>
              <button
                onClick={submitTransfer}
                disabled={busy || lesson.transfer.answers.some((a) => !(inputs[a.id] ?? "").trim())}
                className="mt-6 bg-ink px-6 py-3 font-semibold text-snow hover:bg-sky-deep disabled:opacity-30"
              >
                {busy ? "Проверяю…" : "Показать мой лист доказательств"}
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="m-4 bg-clash-soft px-4 py-3 text-clash">
              {error}. Твой текст не потерян — отправь ещё раз.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
