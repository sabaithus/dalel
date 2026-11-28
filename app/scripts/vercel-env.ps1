# Переносит ключи Gemini из .env.local в настройки проекта Vercel (production).
# Значения не выводятся на экран. Запуск из папки app после `npx vercel link`:
#   powershell -ExecutionPolicy Bypass -File .\scripts\vercel-env.ps1

$ErrorActionPreference = "Stop"
$envFile = Join-Path $PSScriptRoot "..\.env.local"
if (-not (Test-Path $envFile)) { throw "Не найден .env.local" }

$line = Get-Content $envFile | Where-Object { $_ -like "GEMINI_API_KEYS=*" } | Select-Object -First 1
if (-not $line) { throw "В .env.local нет строки GEMINI_API_KEYS=" }
$value = $line.Substring("GEMINI_API_KEYS=".Length).Trim()

# Старое значение (если было) удаляем, ошибку «не найдено» игнорируем
try { npx vercel env rm GEMINI_API_KEYS production --yes 2>$null | Out-Null } catch {}

$value | npx vercel env add GEMINI_API_KEYS production
Write-Host "Готово: GEMINI_API_KEYS добавлен в Vercel (production). Значение не выводилось."
