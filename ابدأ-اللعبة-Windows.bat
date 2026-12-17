@echo off
chcp 65001 >nul
cd /d %~dp0
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org then run this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing game libraries, first time only...
  call npm install --omit=dev
)
echo Starting GIFT MADNESS LIVE...
echo Admin: http://localhost:8080/admin
echo OBS source: http://localhost:8080/live?obs=1
start http://localhost:8080/admin
npm start
pause
