import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16 sm:py-24">
      <h1 className="font-serif text-5xl sm:text-6xl font-bold tracking-tight">Дәлел</h1>
      <p className="mt-2 text-muted">каз. «доказательство»</p>

      <p className="mt-10 font-serif text-2xl leading-snug">
        Студент объясняет тему ИИ-новичку, который ошибается. Потом сам решает задачу с изменённым условием.
        Преподаватель видит не вердикт детектора, а собственные слова студента — каждую реплику в контексте.
      </p>

      <div className="mt-10 flex flex-col sm:flex-row gap-3">
        <Link href="/s/gamblers-fallacy" className="rounded-md bg-accent px-6 py-3 text-center font-bold text-white hover:opacity-90">
          Пройти урок как студент
        </Link>
        <Link href="/teacher" className="rounded-md border border-ink/20 px-6 py-3 text-center font-bold hover:bg-card">
          Кабинет преподавателя
        </Link>
      </div>

      <section className="mt-20 grid gap-10 sm:grid-cols-[1fr_1.4fr] border-t border-line pt-10">
        <h2 className="font-serif text-2xl font-bold">Почему не детектор</h2>
        <div className="space-y-4 leading-relaxed">
          <p>
            Детекторы ИИ-текста ошибаются чаще всего на тех, кто пишет не на родном языке. В исследовании Стэнфорда
            (Liang et al., 2023) 97,8% эссе неносителей английского хотя бы один детектор пометил как написанные ИИ.
          </p>
          <p>
            Стандарт применения ИИ в среднем образовании РК (приказ № 283-НҚ от 28.09.2026) запрещает требовать
            долю ИИ-текста и даёт обучающемуся возможность объяснить ход своей работы. Дәлел превращает это
            объяснение в обучение: объясняя другому, человек понимает сам.
          </p>
        </div>
      </section>

      <section className="mt-12 grid gap-10 sm:grid-cols-[1fr_1.4fr]">
        <h2 className="font-serif text-2xl font-bold">Кто что решает</h2>
        <ul className="space-y-3 leading-relaxed">
          <li><b>Код</b> выбирает следующий шаг новичка, проверяет числовые ответы и то, что каждое доказательство — реальная реплика студента.</li>
          <li><b>Модель</b> сопоставляет реплики с критериями и формулирует слова новичка. Подсказки ответа отсекаются фильтром.</li>
          <li><b>Преподаватель</b> принимает итоговое решение. Дәлел не определяет авторство и не ставит оценку.</li>
        </ul>
      </section>
    </main>
  );
}
