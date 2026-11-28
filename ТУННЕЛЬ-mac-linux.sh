#!/usr/bin/env bash
# Публичная HTTPS-ссылка для друзей (через cloudflared).
# Нужен, если друзья не в твоей Wi-Fi сети. Требует cloudflared (см. подсказку ниже).
set -euo pipefail
cd "$(dirname "$0")"

bold() { printf '\033[1m%s\033[0m\n' "$1"; }
ok()   { printf '\033[32m%s\033[0m\n' "$1"; }
err()  { printf '\033[31m%s\033[0m\n' "$1"; }

if ! command -v cloudflared >/dev/null 2>&1; then
  err "[НУЖЕН cloudflared] — это программа, которая делает временный HTTPS-адрес."
  echo
  echo "Установи одним из способов:"
  echo "  • Mac:            brew install cloudflared"
  echo "  • Linux:          sudo apt-get install -y cloudflared"
  echo "  • Windows:        winget install --id Cloudflare.cloudflared"
  echo
  echo "Потом запусти этот скрипт снова."
  exit 1
fi

if ! curl -sf -o /dev/null http://localhost:5173/; then
  err "[СНАЧАЛА ЗАПУСТИ САЙТ] Открой другое окно и запусти ./ЗАПУСТИТЬ-mac-linux.sh"
  exit 1
fi

bold "=========================================="
bold "   Делаю публичную ссылку для друзей"
bold "=========================================="
echo

TMP_OUT=$(mktemp)
cloudflared tunnel --url http://localhost:5173 --no-autoupdate > "$TMP_OUT" 2>&1 &
TUNNEL_PID=$!
trap 'kill $TUNNEL_PID 2>/dev/null || true; rm -f "$TMP_OUT"' EXIT

URL=""
for _ in $(seq 1 30); do
  sleep 1
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$TMP_OUT" | head -1 || true)
  [ -n "$URL" ] && break
done

if [ -z "$URL" ]; then
  err "Не получилось создать ссылку. Вывод cloudflared:"
  cat "$TMP_OUT"
  exit 1
fi

ok "=========================================="
ok " ССЫЛКА ГОТОВА:"
ok "=========================================="
echo
echo "   $URL"
echo
echo "Отправь эту ссылку друзьям в Telegram или ВК."
echo "Они откроют её на телефоне и будут оценивать друг друга"
echo "в общей ленте — как в настоящем приложении."
echo
echo "Не закрывай это окно, пока друзья тестируют."
echo "Остановить: Ctrl+C"
echo
echo "Подсказка: если ссылка не открывается с телефона —"
echo "проверь, что телефон в той же сети, и открой http://ТВОЙ-IP:5173"
echo
wait $TUNNEL_PID
