@echo off
setlocal
chcp 65001 >nul
title B^&T Manager

where node >nul 2>&1 || (
  echo No encuentro Node.js. Instalalo desde nodejs.org y volve a abrir este archivo.
  pause
  exit /b 1
)

rem Toda la logica esta en lt-manager-app\scripts\depurar.mjs. Mira ese archivo o corre:
rem   abrir-bt-manager.bat --ayuda
node "%~dp0lt-manager-app\scripts\depurar.mjs" %*
set "CODIGO=%errorlevel%"

rem Sin argumentos (doble clic) la ventana espera si algo fallo, para que se alcance a leer.
rem Con argumentos (una IA o un script) devuelve el codigo y listo.
if "%~1"=="" if not "%CODIGO%"=="0" pause
exit /b %CODIGO%
