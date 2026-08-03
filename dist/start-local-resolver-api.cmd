@echo off
setlocal
cd /d "%~dp0"

if not exist "%~dp0local-resolver-api\local-resolver-api.ps1" (
  echo ERROR: local-resolver-api\local-resolver-api.ps1 was not found.
  echo Keep the complete dist folder structure and try again.
  pause
  exit /b 1
)

where powershell.exe >nul 2>&1
if errorlevel 1 (
  echo ERROR: Windows PowerShell powershell.exe was not found.
  echo This POC requires Windows PowerShell 5.1 on Windows 10 or Windows 11.
  pause
  exit /b 1
)

echo Starting AI Model Download Guard Local Resolver API...
echo Keep this window open while testing Chrome downloads.
echo.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0local-resolver-api\local-resolver-api.ps1"
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if not "%EXIT_CODE%"=="0" (
  echo Local Resolver API stopped with exit code %EXIT_CODE%.
  echo Check whether port 127.0.0.1:17831 is already in use or company policy blocked the script.
) else (
  echo Local Resolver API stopped.
)
pause
exit /b %EXIT_CODE%