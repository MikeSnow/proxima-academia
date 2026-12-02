@echo off
chcp 65001 >nul
title Crear acceso directo — Próxima
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = '%~dp0'.TrimEnd('\');" ^
  "$ws = New-Object -ComObject WScript.Shell;" ^
  "foreach ($folder in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {" ^
  "  $lnk = $ws.CreateShortcut((Join-Path $folder 'Próxima Academia RPO.lnk'));" ^
  "  $lnk.TargetPath = 'wscript.exe';" ^
  "  $lnk.Arguments = '\"' + (Join-Path $root 'Proxima_Silencioso.vbs') + '\"';" ^
  "  $lnk.WorkingDirectory = $root;" ^
  "  if (Test-Path (Join-Path $root 'public\proxima.ico')) { $lnk.IconLocation = (Join-Path $root 'public\proxima.ico') + ',0' };" ^
  "  $lnk.Description = 'Próxima: curso interactivo de robótica y espacio';" ^
  "  $lnk.Save();" ^
  "}" ^
  "Write-Host '  [OK] Icono creado en el Escritorio y en el Menu Inicio.' -ForegroundColor Green"
pause
