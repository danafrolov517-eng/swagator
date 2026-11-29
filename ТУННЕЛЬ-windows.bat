@echo off
chcp 65001 >nul
title Свагатор — публичная ссылка для друзей
cd /d %~dp0

echo.
echo   ==========================================
echo     СВАГАТОР - публичная ссылка для друзей
echo   ==========================================
echo.

where cloudflared >nul 2>nul
if errorlevel 1 (
  echo  [НУЖЕН cloudflared] - программа, которая делает временный HTTPS-адрес.
  echo.
  echo  Установи одним из способов:
  echo    winget install --id Cloudflare.cloudflared
  echo    или скачай с https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
  echo.
  echo  Потом запусти этот файл заново.
  pause
  exit /b 1
)

curl -sf -o NUL http://localhost:5173/
if errorlevel 1 (
  echo  [СНАЧАЛА ЗАПУСТИ САЙТ] Открой другое окно и запусти ЗАПУСТИТЬ-windows.bat
  pause
  exit /b 1
)

echo  Создаю ссылку, подожди 10-20 секунд...
echo.

start "Свагатор - туннель" cmd /k "cd /d %~dp0 && cloudflared tunnel --url http://localhost:5173 --no-autoupdate"

echo.
echo  ==========================================
echo   Ссылка появится в новом чёрном окне -
echo   строка вида https://что-то.trycloudflare.com
echo.
echo   Скопируй её и отправь друзьям в Telegram или ВК.
echo   Не закрывай окно туннеля, пока друзья тестируют.
echo  ==========================================
echo.
pause
