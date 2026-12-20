@echo off
chcp 65001 >nul
node "%~dp0setup.js"
if errorlevel 1 goto done
echo.
echo DSH NEXT plugin package:
echo "%~dp0dsh-go-fixed-1.0.0.tgz"
:done
pause
