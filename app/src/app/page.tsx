import Link from "next/link";
import Bota from "@/components/Bota";
import { LESSONS, SUBJECT } from "@/lib/lessons";
import { HOLDOUT_RUNS, errorRates } from "@/lib/proof";

export default function Home() {
  const first = LESSONS[0];
  const blind = errorRates(HOLDOUT_RUNS);
  const blindN = HOLDOUT_RUNS.reduce((a, r) => a + r.n, 0);
  const fcText = `${blind.fcW} из ${blind.fcN}`;
  return (
    <main className="w-full">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <span className="font-display text-xl font-bold tracking-tight">Дәлел</span>
        <nav className="flex gap-6 text-sm font-semibold">
          <Link href="/proof" className="underline-offset-4 hover:underline">Как мы проверяем</Link>
          <Link href="/teacher" className="underline-offset-4 hover:underline">Кабинет преподавателя</Link>
        </nav>
      </header>

      {/* Сразу играем: Бота уже задаёт вопрос */}
      <section className="mx-auto grid max-w-7xl items-stretch gap-6 px-5 pb-16 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
        <div className="flex flex-col justify-center py-6">
          <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            Научи Боту.
            <br />
            Докажи, что понял&nbsp;сам.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            Бота — упрямый верблюжонок с заблуждением. Ты объясняешь ему тему, он спорит и переспрашивает, но ответа не подскажет.
            Потом ты решаешь новую задачу сам. Преподаватель видит твои собственные слова — а не вердикт детектора.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`/s/${first.id}`} className="rounded-full bg-ink px-7 py-4 text-lg font-semibold text-snow transition-colors hover:bg-sky-deep">
              Объяснить Боте
            </Link>
            <a href="#how" className="rounded-full border-2 border-ink px-7 py-4 text-lg font-semibold transition-colors hover:bg-white">
              Как это устроено
            </a>
          </div>
        </div>

        <Link
          href={`/s/${first.id}`}
          className="group relative flex min-h-[420px] flex-col overflow-hidden rounded-[32px] bg-sky p-6 text-white sm:p-8"
          aria-label={`Начать урок «${first.title}»`}
        >
          <div className="rounded-[22px] rounded-bl-md bg-white p-5 text-ink">
            <p className="text-xl font-semibold leading-snug sm:text-2xl">{first.novice.opening}</p>
          </div>
          <div className="mx-auto mt-4 h-56 w-56 transition-transform duration-300 group-hover:-rotate-3 sm:h-72 sm:w-72">
            <Bota mood="confident" />
          </div>
          <p className="mt-auto font-display text-lg font-bold">Ответь ему →</p>
        </Link>
      </section>

      {/* Факты, которые можно проверить — крупно, без карточек */}
      <section className="border-y-2 border-ink bg-white">
        <dl className="mx-auto grid max-w-7xl gap-x-10 gap-y-8 px-5 py-12 sm:px-8 md:grid-cols-4">
          {(
            [
            ["3", "дисциплины", "Вероятность, физика, критическое мышление. Урок — это данные: новый добавляется без единой строки кода."],
            ["100%", "доказательств — реальные реплики", "Модель ссылается на номер реплики, код проверяет, что студент действительно это сказал."],
            [fcText, "ложных засчитываний вслепую", `На ${blindN} новых диалогах, которые система не видела, она ни разу не поставила «доказано» без понимания. Где она ещё ошибается — на странице проверки.`],
            ["0 байт", "ответов на сервере", "Сессия живёт в браузере. Почта, телефоны, ИИН удаляются до отправки в модель."],
          ] as [string, string, string][]).map(([num, label, note]) => (
            <div key={label}>
              <dt className="font-display text-5xl font-bold tracking-tight">{num}</dt>
              <dd className="mt-2 font-semibold">{label}</dd>
              <dd className="mt-1 text-sm leading-relaxed text-muted">{note}</dd>
            </div>
          ))}
        </dl>
        <div className="mx-auto max-w-7xl px-5 pb-10 sm:px-8">
          <Link href="/proof" className="font-semibold underline underline-offset-4">Как получены эти цифры: методика, матрицы ошибок, ограничения</Link>
        </div>
      </section>

      {/* Уроки — платформа, а не одна демка */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Три заблуждения, которые Бота готов защищать</h2>
        <ul className="mt-8 divide-y-2 divide-ink border-y-2 border-ink">
          {LESSONS.map((l, i) => (
            <li key={l.id}>
              <Link href={`/s/${l.id}`} className="group grid items-baseline gap-2 py-6 transition-colors hover:bg-white sm:grid-cols-[4rem_12rem_1fr_auto] sm:gap-6 sm:px-2">
                <span className="font-display text-2xl font-bold text-muted">0{i + 1}</span>
                <span className="text-sm font-semibold uppercase tracking-wide text-sky-deep">{SUBJECT[l.id] ?? "Урок"}</span>
                <span className="font-display text-lg leading-snug">«{l.novice.opening}»</span>
                <span className="font-semibold underline-offset-4 group-hover:underline">Переубедить</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Почему не детектор */}
      <section className="bg-ink text-snow">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.3fr]">
          <p className="font-display text-7xl font-bold leading-none tracking-tight sm:text-8xl">97,8%</p>
          <div className="space-y-4 text-lg leading-relaxed">
            <p>
              эссе неносителей английского хотя бы один ИИ-детектор ошибочно пометил как написанные ИИ (Liang et al., 2023, <i>Patterns</i>).
              В Казахстане студенты пишут на втором и третьем языке — им такие детекторы особенно несправедливы.
            </p>
            <p className="text-snow/80">
              Стандарт применения ИИ в среднем образовании РК (приказ № 283-НҚ от 28.09.2026) запрещает требовать долю ИИ-текста
              и даёт обучающемуся возможность объяснить ход своей работы. Дәлел превращает это объяснение в обучение.
            </p>
          </div>
        </div>
      </section>

      {/* Кто что решает */}
      <section id="how" className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">ИИ здесь говорит. Решает код. Оценивает человек.</h2>
        <div className="mt-10 grid gap-10 md:grid-cols-3">
          <div>
            <p className="font-display text-xl font-bold text-sky-deep">Код</p>
            <p className="mt-2 leading-relaxed">
              Выбирает, что Бота скажет дальше, двигает его уверенность, проверяет числовые ответы и то, что каждое доказательство — реальная
              реплика студента. Модель не может выдумать цитату.
            </p>
          </div>
          <div>
            <p className="font-display text-xl font-bold text-sky-deep">Модель</p>
            <p className="mt-2 leading-relaxed">
              Понимает свободную речь студента и даёт Боте живой голос. Её реплики проходят фильтр: подсказка ответа заменяется проверенной фразой.
            </p>
          </div>
          <div>
            <p className="font-display text-xl font-bold text-sky-deep">Преподаватель</p>
            <p className="mt-2 leading-relaxed">
              Видит слова студента в контексте и противоречия, если студент передумал. Ставит оценку сам. Дәлел не определяет авторство и не ищет
              ИИ-текст.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t-2 border-ink">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-5 py-6 text-sm text-muted sm:px-8">
          <span>Дәлел — ITFest 2026, секция «Minds and Machines in Rethinking Learning» · команда LSJ</span>
          <span>«Бота» по-казахски — верблюжонок</span>
        </div>
      </footer>
    </main>
  );
}
