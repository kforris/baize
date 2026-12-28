@echo off
setlocal
cd /d "%~dp0"
"runtime\node.exe" --disable-warning=ExperimentalWarning "package\bin\try-agent.js"
if errorlevel 1 pause
