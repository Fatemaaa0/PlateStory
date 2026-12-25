@echo off
rem Plate Story - run the site on your own computer. Close this window (or press Ctrl+C) to stop it.
cd /d "%~dp0"
echo.
echo   Plate Story is running at http://localhost:8000
echo   Keep this window open while you use the site.
echo.
start "" "http://localhost:8000"
where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server 8000
) else (
  py -m http.server 8000
)
pause
