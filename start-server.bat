@echo off
setlocal
title Investment App - Dev Server
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found in PATH. Install Node.js first: https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies for the first run...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo.
echo Starting the dev server...
echo The app will open at http://localhost:3000
echo Press Ctrl+C in this window to stop the server.
echo.

start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:3000"
call npm run dev

echo.
echo Server stopped.
pause
