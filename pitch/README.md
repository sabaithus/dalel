# Презентация «Дәлел» (ITFest 2026)

Папка содержит шаблоны и сборщик 10-слайдовой PDF-презентации по требованиям п. 5.3 и 5.4 Положения секции «Minds and Machines in Rethinking Learning».

## Как обновить перед подачей заявки (29.11)

1. Откройте `pitch/config.json` и заполните:
   - `teamName` — название команды или фамилию/имя для индивидуального участия (попадёт в имя файла `<teamName>_Dalel.pdf`);
   - `participant.fullName` и `participant.organization`;
   - `prototype.url` — публичную ссылку на задеплоенный прототип (Vercel).
2. После деплоя положите 4 PNG-скриншота в `pitch/assets/`:
   - `teacher.png` (экран `/teacher`)
   - `dialog.png` (экран `/s/gamblers-fallacy`)
   - `transfer.png` (карточка переноса знаний)
   - `report.png` (отчёт `/report/[sessionId]`)
   *(Пока скриншотов нет, автоматически рендерятся аккуратные UI-заглушки.)*
3. Пересоберите PDF командой:
   ```powershell
   node pitch/build-pdf.mjs
   ```
4. Проверьте готовый файл `pitch/<teamName>_Dalel.pdf` (должно быть ровно 10 слайдов и размер до 20 МБ).
