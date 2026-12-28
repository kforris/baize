@echo off
setlocal
cd /d "%~dp0"
set "option="
if "%~1"=="--no-open" set "option=--no-open"
"runtime\node.exe" --disable-warning=ExperimentalWarning "package\bin\desktop.js" %option%
if errorlevel 1 pause
