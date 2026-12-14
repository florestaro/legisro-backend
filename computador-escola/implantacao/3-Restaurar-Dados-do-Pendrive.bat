@echo off
REM Computador Escola - coloca os dados salvos com "2-Salvar-Dados-no-Pendrive.bat" NESTE computador.
REM Use SO no computador do PROFESSOR (no modo sala de aula, os alunos ficam guardados nele).
title Computador Escola - restaurar dados
set "ORIGEM=%~dp0dados-computador-escola"
set "DESTINO=%APPDATA%\Computador Escola\dados"
if not exist "%ORIGEM%" (
  echo  Nao achei a pasta "dados-computador-escola" ao lado deste arquivo.
  echo  Rode primeiro o "2-Salvar-Dados-no-Pendrive.bat" no computador antigo.
  pause
  exit /b 1
)
echo.
echo  FECHE o Computador Escola antes de continuar (todas as janelas dele).
echo  Os dados que ja existirem neste computador vao para uma copia de seguranca.
echo.
pause
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm"') do set "AGORA=%%d"
if exist "%DESTINO%" (
  robocopy "%DESTINO%" "%APPDATA%\Computador Escola\dados-antes-%AGORA%" /E /R:1 /W:1 /NFL /NDL /NP >nul
)
robocopy "%ORIGEM%" "%DESTINO%" /E /R:1 /W:1 /NFL /NDL /NP
if %errorlevel% geq 8 (
  echo  Deu erro ao copiar. Tente de novo com o Computador Escola fechado.
  pause
  exit /b 1
)
echo.
echo  Pronto! Abra o Computador Escola: os alunos e o progresso estao aqui.
echo.
pause
