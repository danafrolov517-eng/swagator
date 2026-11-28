#!/usr/bin/env bash
# Запуск «Свагатора» на Mac / Linux — одним скриптом.
set -euo pipefail
cd "$(dirname "$0")"

bold() { printf '\033[1m%s\033[0m\n' "$1"; }
ok()   { printf '\033[32m%s\033[0m\n' "$1"; }
err()  { printf '\033[31m%s\033[0m\n' "$1"; }

echo
bold "=========================================="
bold "   СВАГАТОР — запуск"
bold "=========================================="
echo

if ! command -v node >/dev/null 2>&1; then
  err "[ОШИБКА] Node.js не найден."
  echo
  echo "Что делать:"
  echo "  1. Открой https://nodejs.org и скачай версию LTS."
  echo "  2. Установи через Homebrew:  brew install node"
  echo "  3. Запусти этот скрипт заново."
  echo
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "[1/4] Ставлю зависимости фронта (1-2 минуты, один раз)..."
  npm install
fi

if [ ! -d server/node_modules ]; then
  echo "[2/4] Ставлю зависимости сервера (1-2 минуты, один раз)..."
  (cd server && npm install)
fi

if [ ! -f server/.env ]; then
  cp server/.env.example server/.env
  echo "Создал файл server/.env"
fi

if [ ! -f server/prisma/dev.db ]; then
  echo "[3/4] Готовлю базу данных и демо-ленту..."
  (cd server && npx prisma db push --skip-generate && npx prisma generate && npx tsx src/seed.ts)
fi

if [ ! -f .env.local ]; then
  echo "VITE_API=server" > .env.local
  echo "Включён режим сервера: все, кто откроют ссылку, видят общую ленту"
fi

echo "[4/4] Запускаю сервер и сайт..."

cleanup() {
  echo
  echo "Останавливаю..."
  [ -n "${API_PID:-}" ] && kill "$API_PID" 2>/dev/null || true
  [ -n "${WEB_PID:-}" ] && kill "$WEB_PID" 2>/dev/null || true
  exit 0
}
trap cleanup INT TERM

(cd server && npx tsx src/index.ts > /tmp/swagator-api.log 2>&1) &
API_PID=$!
sleep 3
npx vite --port 5173 --host > /tmp/swagator-web.log 2>&1 &
WEB_PID=$!
sleep 5

IP=$(hostname -I 2>/dev/null | awk '{print $1}' || true)
[ -z "$IP" ] && IP=$(ipconfig getifaddr en0 2>/dev/null || true)

ok "=========================================="
ok " ГОТОВО!"
ok "=========================================="
echo
echo "  Сайт на этом компьютере:  http://localhost:5173"
if [ -n "$IP" ]; then
  echo "  Сайт с телефона (тот же Wi-Fi):  http://$IP:5173"
fi
echo
echo "  Друзьям из любой точки: запусти ./ТУННЕЛЬ-mac-linux.sh"
echo "  Остановить: Ctrl+C в этом окне"
echo
echo "  Логи сервера: /tmp/swagator-api.log"
echo "  Логи сайта:   /tmp/swagator-web.log"
echo

if command -v open >/dev/null 2>&1; then open http://localhost:5173; fi
wait
