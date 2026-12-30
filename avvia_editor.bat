@echo off
rem Avvia l'editor di HIL 2026: accende il server, aspetta che risponda e apre il browser di sistema.
rem Se il server e' gia' acceso apre solo il browser. Per spegnerlo: chiudere la finestra "HIL 2026 - server editor".
setlocal
set "PORTA=5174"
set "URL=http://localhost:%PORTA%/"
set "FIRMA=<title>Editor"
set "ATTESA=120"
title HIL 2026 - avvio editor

where node >nul 2>nul
if errorlevel 1 (
    echo Node.js non trovato: installalo da https://nodejs.org e riprova.
    pause
    exit /b 1
)

call :pronto
if not errorlevel 1 goto apri

rem risponde qualcosa, ma non e' l'editor: la porta e' di un altro programma
curl -s -o nul --max-time 3 "%URL%"
if not errorlevel 1 (
    echo La porta %PORTA% e' occupata da un altro programma: chiudilo e riprova.
    pause
    exit /b 1
)

echo Avvio del server...
start "HIL 2026 - server editor" /min /D "%~dp0." cmd /k "node editor\server.mjs --no-open"

echo Attendo che %URL% risponda...
set /a N=0
:attendi
call :pronto
if not errorlevel 1 goto apri
set /a N+=1
if %N% geq %ATTESA% (
    echo Il server non risponde: guarda il messaggio nella finestra "HIL 2026 - server editor".
    pause
    exit /b 1
)
rem pausa di un secondo
ping -n 2 127.0.0.1 >nul
goto attendi

:apri
echo Pronto: apro %URL%
start "" "%URL%"
exit /b 0

rem errorlevel 0 se all'indirizzo risponde davvero l'editor
:pronto
curl -s --max-time 5 "%URL%" 2>nul | findstr /i /c:"%FIRMA%" >nul
exit /b %errorlevel%
