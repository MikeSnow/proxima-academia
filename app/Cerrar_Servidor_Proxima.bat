@echo off
chcp 65001 >nul
title Cerrar servidor Próxima
powershell -NoProfile -Command "try { Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:5174/api/shutdown' -TimeoutSec 2 | Out-Null; Write-Host 'Servidor Próxima detenido.' -ForegroundColor Green } catch { Write-Host 'Próxima ya estaba cerrado.' -ForegroundColor Yellow }"
timeout /t 2 >nul
