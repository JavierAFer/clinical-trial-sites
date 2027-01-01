@echo off
cd /d "%~dp0"
node -e "fetch('http://127.0.0.1:3081/').catch(()=>process.exit(1))"
if errorlevel 1 (
  start "" /b node centros.cjs
  timeout /t 2 >nul
)
start "" http://127.0.0.1:3081/
exit
