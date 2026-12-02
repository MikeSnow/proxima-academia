@echo off
rem Doble clic: sube la clave de firma de Proxima a los secretos de GitHub (environment release).
rem Usa Git Bash y tu sesion de gh. Ejecutalo tu: la clave va directamente de este PC a GitHub.
cd /d "%~dp0.."
"C:\Program Files\Git\bin\bash.exe" tools/configurar_secretos.sh
pause
