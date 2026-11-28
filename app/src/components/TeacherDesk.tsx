"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getLessonClient } from "@/lib/content-client";
import { isEffectivelyMet } from "@/lib/engine/moves";
import { LESSONS, SUBJECT } from "@/lib/lessons";
import { MODE_LABEL, deleteSession, loadSessions, type AiMode, type SavedSession } from "@/lib/store";

export default function TeacherDesk() {
  const [lessonId, setLessonId] = useState(LESSONS[0].id);
  const [mode, setMode] = useState<AiMode>("self");
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // localStorage доступен только после монтирования — это синхронизация с внешним хранилищем
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSessions(loadSessions());
    setOrigin(window.location.origin);
  }, []);

  const link = `${origin}/s/${lessonId}?mode=${mode}`;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6">
      <header className="flex items-center justify-between">
        <Link href="/" className="font-display text-xl font-bold tracking-tight">Дәлел</Link>
        <Link href="/proof" className="text-sm font-semibold underline-offset-4 hover:underline">Как мы проверяем</Link>
      </header>
      <h1 className="mt-8 font-display text-4xl font-extrabold tracking-tight">Кабинет преподавателя</h1>
      <p className="mt-2 max-w-2xl leading-relaxed text-muted">
        Выберите урок и режим по Стандарту МП РК № 283-НҚ, отправьте ссылку студентам. Отчёты появятся ниже — с подписью сервера,
        цитатами и противоречиями. Оценку ставите вы.
      </p>

      <section className="mt-8 rounded-[28px] border-2 border-ink bg-white p-5 sm:p-7">
        <h2 className="font-display text-xl font-bold">1. Урок</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {LESSONS.map((l) => (
            <button
              key={l.id}
              onClick={() => setLessonId(l.id)}
              aria-pressed={lessonId === l.id}
              className={`rounded-[22px] border-2 p-4 text-left transition ${
                lessonId === l.id ? "border-ink bg-sky-soft" : "border-line hover:border-ink"
              }`}
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-sky-deep">{SUBJECT[l.id]}</span>
              <span className="mt-1 block font-semibold leading-snug">{l.title}</span>
            </button>
          ))}
        </div>

        <h2 className="mt-7 font-display text-xl font-bold">2. Режим задания</h2>
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Режим выполнения">
          {(Object.keys(MODE_LABEL) as AiMode[]).map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full border-2 px-4 py-2 font-semibold transition ${mode === m ? "border-ink bg-ink text-snow" : "border-line hover:border-ink"}`}
            >
              {MODE_LABEL[m]}
            </button>
          ))}
        </div>

        <h2 className="mt-7 font-display text-xl font-bold">3. Ссылка для студентов</h2>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input readOnly value={link} aria-label="Ссылка для студентов" className="flex-1 rounded-full border-2 border-line bg-snow px-5 py-3 text-sm" />
          <button
            onClick={() =>
              navigator.clipboard.writeText(link).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              })
            }
            className="rounded-full bg-ink px-6 py-3 font-semibold text-snow transition-colors hover:bg-sky-deep"
          >
            {copied ? "Скопировано" : "Скопировать"}
          </button>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-2xl font-bold">Отчёты на этом устройстве</h2>
        {sessions.length === 0 ? (
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">
            Пока пусто. Откройте ссылку выше в этом браузере и пройдите урок — отчёт появится здесь. В прототипе отчёты хранятся только в
            браузере; на сервере ответов нет.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {sessions.map((s) => {
              const lesson = getLessonClient(s.lessonId);
              const total = lesson?.criteria.length ?? 0;
              const proven = lesson ? lesson.criteria.filter((c) => isEffectivelyMet(s.dialog.verdicts[c.id])).length : 0;
              const conflicts = Object.values(s.dialog.verdicts).filter((v) => v.counterEvidence.length > 0).length;
              const ok = s.transfer?.answers.filter((a) => a.ok).length ?? 0;
              const all = s.transfer?.answers.length ?? 0;
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[22px] border-2 border-line bg-white px-5 py-4">
                  <div className="min-w-40 flex-1">
                    <p className="font-semibold">{s.alias}</p>
                    <p className="text-sm text-muted">
                      {lesson?.title} · {new Date(s.createdAt).toLocaleString("ru-RU")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5" aria-label={`Доказано ${proven} из ${total}`}>
                    {Array.from({ length: total }, (_, i) => (
                      <span key={i} className={`h-4 w-4 rounded-full border-2 border-ink ${i < proven ? "bg-ink" : ""}`} />
                    ))}
                  </div>
                  <p className="text-sm">
                    задача <b>{all ? `${ok} из ${all}` : "—"}</b>
                    {conflicts > 0 && <span className="ml-2 font-semibold text-clash">противоречий: {conflicts}</span>}
                  </p>
                  <div className="flex gap-4">
                    <Link href={`/report/${s.id}`} className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-snow hover:bg-sky-deep">
                      Открыть отчёт
                    </Link>
                    <button
                      onClick={() => {
                        deleteSession(s.id);
                        setSessions(loadSessions());
                      }}
                      className="text-sm text-muted underline underline-offset-4"
                    >
                      Удалить
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
