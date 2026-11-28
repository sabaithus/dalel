# Переносит GEMINI_API_KEYS и SESSION_SECRET из .env.local в настройки проекта Vercel (production).
# Значения не выводятся на экран. Запуск из папки app после `npx vercel link`:
#   powershell -ExecutionPolicy Bypass -File .\scripts\vercel-env.ps1

$ErrorActionPreference = "Stop"
$envFile = Join-Path $PSScriptRoot "..\.env.local"
if (-not (Test-Path $envFile)) { throw "Не найден .env.local" }

function Push-Var([string]$name) {
  $line = Get-Content $envFile | Where-Object { $_ -like "$name=*" } | Select-Object -First 1
  if (-not $line) { throw "В .env.local нет строки $name=" }
  $value = $line.Substring($name.Length + 1).Trim()
  try { npx vercel env rm $name production --yes 2>$null | Out-Null } catch {}
  $value | npx vercel env add $name production
  Write-Host "Готово: $name добавлен в Vercel (production). Значение не выводилось."
}

Push-Var "GEMINI_API_KEYS"
Push-Var "SESSION_SECRET"
