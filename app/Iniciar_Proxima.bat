@echo off
chcp 65001 >nul
title Próxima · Academia RPO
cd /d "%~dp0"
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] No se encontro Node.js instalado en este equipo.
  pause
  exit /b 1
)
if not exist "%~dp0node_modules" (
  echo Instalando dependencias por primera vez...
  call npm install
)
node "%~dp0scripts\standalone-server.mjs" --app-window
if %ERRORLEVEL% NEQ 0 pause
