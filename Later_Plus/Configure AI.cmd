@echo off
setlocal
cd /d "%~dp0"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -STA -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\Start-Later.ps1" -ConfigureOnly
set "rc=%errorlevel%"
if not "%rc%"=="0" echo Launcher exited with error %rc%.
echo.
pause
exit /b %rc%
