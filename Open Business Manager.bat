@echo off
setlocal
cd /d "%~dp0"

if not exist "node_modules\vite\bin\vite.js" (
  echo Installing app packages...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo Building the app...
  call npm run build
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

start "MG Home Interior server" cmd /k "cd /d ""%~dp0"" && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort"
timeout /t 2 /nobreak >nul
start "" "http://localhost:4173/"
endlocal
