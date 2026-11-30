@echo off
chcp 65001 >nul
title Свагатор — запуск
cd /d %~dp0

echo.
echo   ==========================================
echo      СВАГАТОР  —  запуск одним файлом
echo   ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo  [ОШИБКА] Не найден Node.js.
  echo.
  echo  Что делать:
  echo   1. Открой https://nodejs.org и скачай версию LTS ^(большая кнопка слева^).
  echo   2. Установи ^(не забудь поставить галочку Add to PATH^).
  echo   3. Закрой это окно и запусти ЗАПУСТИТЬ-windows.bat заново.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo  [1/4] Устанавливаю зависимости фронта ^(1-2 минуты, один раз^)...
  call npm install
)

if not exist server\node_modules (
  echo  [2/4] Устанавливаю зависимости сервера ^(1-2 минуты, один раз^)...
  pushd server
  call npm install
  popd
)

if not exist server\.env (
  copy server\.env.example server\.env >nul
  echo  Создал файл server\.env
)

if not exist server\prisma\dev.db (
  echo  [3/4] Готовлю базу данных и демо-ленту...
  pushd server
  call npx prisma db push --skip-generate
  call npx prisma generate
  call npx tsx src/seed.ts
  popd
)

if not exist .env.local (
  echo VITE_API=server> .env.local
  echo  Включён режим сервера: все, кто откроют ссылку, видят общую ленту
)

echo  [4/4] Запускаю сервер...
start "Свагатор — API (порт 8080)" cmd /k "cd /d %~dp0server && npx tsx src\index.ts"

timeout /t 2 >nul
echo  Запускаю интерфейс...
start "Свагатор — сайт (порт 5173)" cmd /k "cd /d %~dp0 && npx vite --port 5173 --host"

timeout /t 9 >nul
start "" http://localhost:5173

echo.
echo  ==========================================
echo   ГОТОВО! Открылся сайт: http://localhost:5173
echo.
echo   Чтобы позвать друзей:
echo    - тот же Wi-Fi:  открой в браузере на ТЕЛЕФОНЕ
echo      http://ТВОЙ-IP:5173 ^(IP покажет ТУННЕЛЬ-windows.bat^)
echo    - из любой точки: запусти ТУННЕЛЬ-windows.bat и отправь другу ссылку
echo.
echo   Не закрывай два чёрных окна — это сервер и сайт.
echo  ==========================================
echo.
pause
