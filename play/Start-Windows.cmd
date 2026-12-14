@echo off
cd /d "%~dp0"
where py >nul 2>&1
if %errorlevel%==0 (
  py -3 start_game.py
) else (
  python start_game.py
)
if errorlevel 1 (
  echo Please install Python 3.9 or later, or open ..\dist\index.html directly.
  pause
)
