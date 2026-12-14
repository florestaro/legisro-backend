@echo off
REM Computador Escola - copia os dados (alunos, senhas, progresso, arquivos) DESTE computador para a pasta
REM onde este .bat esta (por exemplo, o pen drive). Use no computador que ja tem os alunos cadastrados.
title Computador Escola - salvar dados
set "ORIGEM=%APPDATA%\Computador Escola\dados"
set "DESTINO=%~dp0dados-computador-escola"
echo.
echo  FECHE o Computador Escola antes de continuar (todas as janelas dele).
echo.
pause
if not exist "%ORIGEM%" (
  echo  Nao achei dados em "%ORIGEM%".
  echo  Se voce usa a versao PORTATIL, copie a pasta "dados" que fica ao lado do Computador-Escola-Portatil.exe.
  pause
  exit /b 1
)
robocopy "%ORIGEM%" "%DESTINO%" /E /R:1 /W:1 /NFL /NDL /NP
if %errorlevel% geq 8 (
  echo  Deu erro ao copiar. Confira se o pen drive tem espaco e tente de novo.
  pause
  exit /b 1
)
echo.
echo  Pronto! Os dados foram salvos em:
echo     %DESTINO%
echo  Leve este pen drive para o computador do PROFESSOR na igreja e rode "3-Restaurar-Dados-do-Pendrive.bat".
echo.
pause
