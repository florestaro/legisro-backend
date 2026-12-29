@echo off
REM Computador Escola - instala o programa E prepara este computador para a rede da sala, de uma vez.
REM Use em TODOS os computadores (professor e alunos): dois cliques neste arquivo.
REM Ele procura o Instalar-Computador-Escola.exe nesta pasta (ou na pasta de cima / em Downloads).
title Computador Escola - instalar neste computador
setlocal
set "INST="
if exist "%~dp0Instalar-Computador-Escola.exe" set "INST=%~dp0Instalar-Computador-Escola.exe"
if not defined INST if exist "%~dp0..\Instalar-Computador-Escola.exe" set "INST=%~dp0..\Instalar-Computador-Escola.exe"
if not defined INST if exist "%USERPROFILE%\Downloads\Instalar-Computador-Escola.exe" set "INST=%USERPROFILE%\Downloads\Instalar-Computador-Escola.exe"
if not defined INST (
  echo.
  echo  Nao achei o arquivo Instalar-Computador-Escola.exe.
  echo  Coloque-o na mesma pasta deste arquivo e tente de novo.
  echo.
  pause
  exit /b 1
)
echo.
echo  [1/2] Instalando o Computador Escola (leva uns 30 segundos)...
echo        Se aparecer "O Windows protegeu o computador": Mais informacoes ^> Executar assim mesmo.
"%INST%" /S
if %errorlevel% neq 0 (
  echo  A instalacao nao terminou. Tente dar dois cliques no Instalar-Computador-Escola.exe.
  pause
  exit /b 1
)
echo        Pronto: o icone "Computador Escola" esta na area de trabalho.
echo.
echo  [2/2] Preparando a rede da sala (Firewall, rede privada, nao dormir na tomada).
echo        O Windows vai pedir permissao de ADMINISTRADOR: clique em "Sim".
if exist "%~dp01-Preparar-Computador.bat" (
  powershell -NoProfile -Command "Start-Process -FilePath '%~dp01-Preparar-Computador.bat' -Verb RunAs -Wait" || echo  Sem permissao de administrador: rode depois o 1-Preparar-Computador.bat como administrador.
) else (
  echo  Nao achei o 1-Preparar-Computador.bat nesta pasta: rode-o depois, como administrador.
)
echo.
echo  Tudo certo! Agora abra o Computador Escola pelo icone da area de trabalho e
echo  escolha, em "Rede da sala", se este e o computador do INSTRUTOR ou de ALUNO
echo  (veja o 0-LEIA-PRIMEIRO.txt, passos 3 e 4).
echo.
pause
