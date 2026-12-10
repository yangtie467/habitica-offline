@echo off
rem Habitica offline - start the local save service, then open the game in the browser.
rem Keep the "Habitica save service" window open while you play.
cd /d "%~dp0"
if not exist "%~dp0tools\habitica-save-server.ps1" (
  echo tools\habitica-save-server.ps1 was not found next to this file.
  pause
  exit /b 1
)
start "Habitica save service - keep this window open" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\habitica-save-server.ps1"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8765/"
exit /b 0
