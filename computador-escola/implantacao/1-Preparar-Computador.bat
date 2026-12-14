@echo off
REM Computador Escola - prepara ESTE computador para a rede da sala (Wi-Fi ou cabo).
REM Rode em TODOS os computadores (professor e alunos), com o botao direito > "Executar como administrador".
title Computador Escola - preparar este computador
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo.
  echo  Este arquivo precisa de permissao de administrador.
  echo  Feche esta janela, clique com o BOTAO DIREITO no arquivo e escolha
  echo  "Executar como administrador".
  echo.
  pause
  exit /b 1
)
echo.
echo  [1/4] Marcando a rede (Wi-Fi ou cabo) como PRIVADA...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetConnectionProfile | ForEach-Object { Set-NetConnectionProfile -InterfaceIndex $_.InterfaceIndex -NetworkCategory Private }"
echo  [2/4] Liberando o Computador Escola no Firewall (porta TCP 47123 e UDP 47124)...
netsh advfirewall firewall delete rule name="Computador Escola - sala (TCP 47123)" >nul 2>&1
netsh advfirewall firewall delete rule name="Computador Escola - busca (UDP 47124)" >nul 2>&1
netsh advfirewall firewall add rule name="Computador Escola - sala (TCP 47123)" dir=in action=allow protocol=TCP localport=47123 profile=private,domain >nul
netsh advfirewall firewall add rule name="Computador Escola - busca (UDP 47124)" dir=in action=allow protocol=UDP localport=47124 profile=private,domain >nul
echo  [3/4] Na tomada, o computador nao dorme nem hiberna (a tela apaga em 30 minutos)...
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change monitor-timeout-ac 30
echo  [4/4] Endereco deste computador na rede:
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | ForEach-Object { '         ' + $_.IPAddress + '   (' + $_.InterfaceAlias + ')' }"
echo.
echo  Pronto! Este computador esta preparado para o Computador Escola.
echo.
pause
