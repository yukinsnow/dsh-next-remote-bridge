@echo off
chcp 65001 >nul
node "%~dp0setup.js"
if errorlevel 1 goto done
echo.
echo DSH NEXT plugin package:
echo "%~dp0dsh-next-remote-bridge-1.0.1.tgz"
:done
pause
