@echo off
title SHOWMEWHERE E.A.S. - Inventario Patrimonial
cd /d "%~dp0"

echo ============================================================
echo   SHOWMEWHERE E.A.S. - Gestion de Inventario Patrimonial
echo ============================================================
echo.

if not exist "dist\index.html" (
  echo Compilando interfaz por primera vez...
  call npm run build
)

echo Iniciando servidor local en http://localhost:3001 ...
echo (Manten esta ventana abierta mientras uses la app)
echo.

start "" "http://localhost:3001"
node server/index.js
pause
