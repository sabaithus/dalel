import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, "config.json");
const templatePath = path.join(__dirname, "slides.template.html");
const stylesPath = path.join(__dirname, "styles.css");
const buildDir = path.join(__dirname, "build");

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const template = fs.readFileSync(templatePath, "utf8");
const styles = fs.readFileSync(stylesPath, "utf8");

const WIREFRAMES = {
  dialog: `
    <div class="wireframe">
      <div style="display:flex; justify-content:space-between; font-size:12px; color:#475569; font-weight:600;">
        <span>Режим: Ограниченно с ИИ (№ 283-НҚ)</span>
        <span>Ход 1 из 3</span>
      </div>
      <div class="wf-bubble wf-bubble--ai"><strong>Бота (ИИ-новичок):</strong> У честной монеты пять раз подряд выпал орёл. Теперь ведь решка вероятнее, да?</div>
      <div class="wf-bubble wf-bubble--student"><strong>Студент 1:</strong> Нет, шансы равные. Почта: student@example.com, тел: +7 700 000 00 00.</div>
      <div class="wf-bubble wf-bubble--ai"><strong>Бота:</strong> Как ты получил свой ответ? Что происходит с монетой от броска к броску?</div>
      <div class="wf-note">[Место под живой скриншот после деплоя: pitch/assets/dialog.png]</div>
    </div>`,
  transfer: `
    <div class="wireframe">
      <div style="font-size:13px; font-weight:700; color:#0F172A;">Задача переноса · Диалог с ИИ закрыт</div>
      <div style="font-size:13px; color:#334155; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; padding:8px 10px;">
        В мешке 2 синих и 1 красный шар. Первым достали синий. Укажи вероятность снова достать синий:
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:13px;">
        <div style="background:#FFFFFF; border:1px solid #CBD5E1; border-radius:8px; padding:8px;">
          <strong>1) Шар вернули:</strong> <span class="mono" style="color:#0D9488; font-weight:700;">2/3</span>
        </div>
        <div style="background:#FFFFFF; border:1px solid #CBD5E1; border-radius:8px; padding:8px;">
          <strong>2) Шар НЕ вернули:</strong> <span class="mono" style="color:#1D4ED8; font-weight:700;">1/2</span>
        </div>
      </div>
      <div style="background:#FFFFFF; border:1px solid #CBD5E1; border-radius:8px; padding:8px; font-size:12.5px; color:#475569;">
        Объяснение ученика: без возврата состав мешка меняется, а с возвратом условия повторяются.
      </div>
      <div class="wf-note">[Место под живой скриншот после деплоя: pitch/assets/transfer.png]</div>
    </div>`,
  report: `
    <div class="wireframe">
      <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:700;">
        <span>Критерий C2 · Объяснение причины</span>
        <span class="badge badge--met">Подтверждено (t2)</span>
      </div>
      <div style="background:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; padding:9px 11px; font-size:13px; color:#0F172A;">
        <strong>Реплика ученика (клик → контекст):</strong> «монета не запоминает прошлые броски»
      </div>
      <div style="background:#FFFBEB; border:1px solid #FDE68A; border-radius:8px; padding:9px 11px; font-size:12.5px; color:#92400E;">
        <span class="badge badge--ai">Предложение ИИ</span> Что уточнить учителю: попросить пример отличия с возвратом и без возврата.
      </div>
      <div class="wf-note">[Место под живой скриншот после деплоя: pitch/assets/report.png]</div>
    </div>`,
  teacher: `
    <div class="wireframe">
      <div style="font-size:13.5px; font-weight:700; color:#0F172A;">Кабинет учителя (/teacher)</div>
      <div style="background:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; padding:9px 11px; font-size:13px;">
        <strong>Урок:</strong> Ошибка игрока (вводный курс вероятности, 1 курс вуза / 10–11 кл.)
      </div>
      <div style="background:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; padding:9px 11px; font-size:12.5px; line-height:1.4;">
        <strong>Режим по Стандарту № 283-НҚ:</strong><br/>
        • Самостоятельно &nbsp;• <strong>Ограниченно с ИИ</strong> &nbsp;• Разрешено с ИИ
      </div>
      <div style="background:#EFF6FF; border:1px solid #BFDBFE; border-radius:8px; padding:8px 11px; font-size:12.5px; color:#1E40AF;">
        Ссылка для ученика сформирована (без сбора ФИО)
      </div>
      <div class="wf-note">[Место под живой скриншот после деплоя: pitch/assets/teacher.png]</div>
    </div>`,
};

function getByPath(obj, dotPath) {
  return dotPath.split(".").reduce((acc, k) => (acc ? acc[k] : undefined), obj);
}

const botaDir = path.resolve(__dirname, "..", "app", "public", "bota");

const BOTA_SVG_FALLBACK = `<svg viewBox="0 0 220 210" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Бота">
  <rect x="52" y="150" width="16" height="44" rx="6" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <rect x="78" y="150" width="16" height="44" rx="6" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <rect x="118" y="150" width="16" height="44" rx="6" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <rect x="144" y="150" width="16" height="44" rx="6" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <ellipse cx="96" cy="104" rx="30" ry="26" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <ellipse cx="100" cy="138" rx="66" ry="34" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <path d="M150 128 L146 84 L172 84 L170 128 Z" fill="#E3A53B" stroke="#121417" stroke-width="5" stroke-linejoin="round"/>
  <ellipse cx="138" cy="38" rx="7" ry="12" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <ellipse cx="178" cy="38" rx="7" ry="12" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <circle cx="156" cy="64" r="32" fill="#E3A53B" stroke="#121417" stroke-width="5"/>
  <ellipse cx="166" cy="82" rx="20" ry="14" fill="#F6DDB0" stroke="#121417" stroke-width="5"/>
  <path d="M138 60 q6 -5 12 0" stroke="#121417" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M158 58 q6 -5 12 0" stroke="#121417" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M160 86 q8 4 14 -2" stroke="#121417" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M36 128 q-12 6 -8 22" stroke="#121417" stroke-width="5" fill="none" stroke-linecap="round"/>
</svg>`;

let html = template.replace(/\{\{\s*STYLES\s*\}\}/, () => styles);

html = html.replace(/\{\{\s*BOTA:(\w+)\s*\}\}/g, (_, mood) => {
  const imgPath = path.join(botaDir, `${mood}.png`);
  if (fs.existsSync(imgPath)) {
    const b64 = fs.readFileSync(imgPath).toString("base64");
    return `<img src="data:image/png;base64,${b64}" alt="Бота — ${mood}" />`;
  }
  return BOTA_SVG_FALLBACK;
});

html = html.replace(/\{\{\s*SCREENSHOT:([a-zA-Z0-9_-]+)\s*\}\}/g, (_, key) => {
  const rel = config.screenshots?.[key];
  if (rel) {
    const abs = path.join(__dirname, rel);
    if (fs.existsSync(abs)) {
      const ext = path.extname(abs).toLowerCase();
      const mime = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : ext === ".webp" ? "image/webp" : "image/png";
      const b64 = fs.readFileSync(abs).toString("base64");
      return `<img class="shot-img" src="data:${mime};base64,${b64}" alt="${key}" />`;
    }
  }
  return WIREFRAMES[key] ?? `<div class="wireframe"><div class="wf-note">[Скриншот ${key}]</div></div>`;
});

html = html.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (full, key) => {
  const val = getByPath(config, key);
  return val !== undefined ? String(val) : full;
});

fs.mkdirSync(buildDir, { recursive: true });
const htmlOut = path.join(buildDir, "deck.html");
fs.writeFileSync(htmlOut, html, "utf8");

const pdfName = `${config.teamName}_${config.projectName}.pdf`;
const pdfOut = path.join(__dirname, pdfName);

const browsers = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
];
const browser = browsers.find((p) => fs.existsSync(p));
if (!browser) {
  throw new Error("Не найден Chrome или Edge для генерации PDF.");
}

const fileUrl = `file:///${htmlOut.replace(/\\/g, "/")}`;
execFileSync(
  browser,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--no-pdf-header-footer",
    "--virtual-time-budget=3000",
    `--print-to-pdf=${pdfOut}`,
    fileUrl,
  ],
  { stdio: "inherit" },
);

const stats = fs.statSync(pdfOut);
const sizeMb = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`PDF собран: ${pdfOut} (${sizeMb} МБ, лимит Положения: 20 МБ)`);
