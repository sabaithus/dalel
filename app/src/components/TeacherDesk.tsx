"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getLessonClient } from "@/lib/content-client";
import { MODE_LABEL, deleteSession, loadSessions, type AiMode, type SavedSession } from "@/lib/store";

export default function TeacherDesk() {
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

  const link = `${origin}/s/gamblers-fallacy?mode=${mode}`;

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      <Link href="/" className="text-sm text-muted underline underline-offset-4">Дәлел</Link>
      <h1 className="mt-2 font-serif text-3xl font-bold">Кабинет преподавателя</h1>

      <section className="mt-8 rounded-lg border border-line bg-card p-5">
        <h2 className="font-bold">Задание: «Ошибка игрока» (вероятность)</h2>
        <fieldset className="mt-4">
          <legend className="text-sm text-muted">Режим выполнения по Стандарту МП РК № 283-НҚ</legend>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:gap-5">
            {(Object.keys(MODE_LABEL) as AiMode[]).map((m) => (
              <label key={m} className="flex items-center gap-2">
                <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
                {MODE_LABEL[m]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input readOnly value={link} aria-label="Ссылка для студентов" className="flex-1 rounded-md border border-line bg-paper px-3 py-2 text-sm" />
          <button
            onClick={() => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
            className="rounded-md bg-accent px-4 py-2 font-bold text-white"
          >
            {copied ? "Скопировано" : "Скопировать ссылку"}
          </button>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-xl font-bold">Пройденные сессии на этом устройстве</h2>
        {sessions.length === 0 ? (
          <p className="mt-3 leading-relaxed text-muted">
            Пока нет ни одной. Откройте ссылку выше в этом браузере и пройдите урок — отчёт появится здесь.
            В прототипе данные хранятся только в браузере; на сервере ничего не сохраняется.
          </p>
        ) : (
          <table className="mt-4 w-full border-collapse text-left">
            <thead className="text-sm text-muted">
              <tr>
                <th className="border-b border-line py-2 font-normal">Студент</th>
                <th className="border-b border-line py-2 font-normal">Подтверждено в разговоре</th>
                <th className="border-b border-line py-2 font-normal">Задача</th>
                <th className="border-b border-line py-2" />
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const lesson = getLessonClient(s.lessonId);
                const total = lesson?.criteria.length ?? 0;
                const met = Object.values(s.dialog.verdicts).filter((v) => v.status === "met").length;
                const conflicts = Object.values(s.dialog.verdicts).filter((v) => v.counterEvidence.length > 0).length;
                const ok = s.transfer?.answers.filter((a) => a.ok).length ?? 0;
                const all = s.transfer?.answers.length ?? 0;
                return (
                  <tr key={s.id}>
                    <td className="border-b border-line py-2 pr-3">
                      {s.alias}
                      <span className="block text-xs text-muted">{new Date(s.createdAt).toLocaleString("ru-RU")}</span>
                    </td>
                    <td className="border-b border-line py-2 pr-3">
                      {met} из {total}
                      {conflicts > 0 && <span className="block text-xs text-warn">противоречий: {conflicts}</span>}
                    </td>
                    <td className="border-b border-line py-2 pr-3">{all ? `${ok} из ${all} верно` : "—"}</td>
                    <td className="border-b border-line py-2 text-right">
                      <Link href={`/report/${s.id}`} className="font-bold underline underline-offset-4">Отчёт</Link>
                      <button
                        onClick={() => { deleteSession(s.id); setSessions(loadSessions()); }}
                        className="ml-4 text-sm text-muted underline underline-offset-4"
                      >
                        Удалить
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
