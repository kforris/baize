@echo off
setlocal
if not "%~1"=="" (
  cd /d "%~1" || exit /b 1
) else (
  cd /d "%~dp0"
)
"%~dp0runtime\node.exe" --disable-warning=ExperimentalWarning "%~dp0package\bin\personal-desktop.js"
if errorlevel 1 pause
