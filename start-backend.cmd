@echo off
rem Starts the VILA API on http://127.0.0.1:8000 with an upload limit suited to videos.
rem Windows lets two servers share one port, so a server that is already running is detected first.
if "%~1"=="" netstat -ano | findstr /R /C:":8000 .*LISTENING" >nul && (
  echo Port 8000 is already in use. Close the other backend window, then start this file again.
  pause
  exit /b 1
)
cd /d "%~dp0backend"
set "PHP_INI_SCAN_DIR=%CD%\php"
php artisan serve %*
