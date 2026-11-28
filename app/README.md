# Дәлел: приложение

Это код сайта https://dalel-umber.vercel.app. Описание проекта, метрики и роль человека и ИИ лежат в [корневом README](../README.md).

## Запуск

```bash
npm install
npm run dev        # http://localhost:3000
```

В `.env.local` нужны две переменные:

```
GEMINI_API_KEYS=ключ1,ключ2        # через запятую; при исчерпании квоты ключи сменяются
SESSION_SECRET=длинная-случайная-строка   # подпись HMAC для состояния диалога и отчётов
```

## Команды

| Команда | Что делает |
|---|---|
| `npm test` | Офлайн-тесты ядра, без запросов к модели |
| `EVAL=1 LESSON=gamblers-fallacy npm test` | Прогон оценки на Gemini по размеченному набору; тратит квоту |
| `EVAL=1 DATASET=holdout npm test` | Слепой прогон по замороженному набору |
| `npm run build` | Продакшн-сборка |
| `scripts/vercel-env.ps1` | Передаёт переменные окружения в Vercel |

## Где что лежит

- `src/lib/engine/`: ядро.
  - `evidence.ts`: проверка доказательств по номерам реплик.
  - `moves.ts`: выбор хода и фильтр подсказок.
  - `orchestrate.ts`: ход диалога целиком.
  - `bota.ts`: настроение и уверенность Боты.
- `src/lib/llm/gemini.ts`: цепочка моделей, ротация ключей, таймауты.
- `src/lib/integrity.ts`: подписи HMAC.
- `src/lib/ratelimit.ts`: лимиты запросов.
- `src/lib/privacy/scrub.ts`: удаление личных данных.
- `src/app/api/{turn,transfer,verify}`: API-маршруты.
- `content/`: уроки в JSON. Новый урок добавляется файлом и строкой в `src/lib/lessons.ts`.
- `eval/`: наборы данных, `score.ts` (подсчёт FCR, MR и κ), результаты в `eval/runs/`.
