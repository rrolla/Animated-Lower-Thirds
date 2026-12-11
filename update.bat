@echo off
rem Downloads the newest Animated Lower Thirds from GitHub into this folder.
rem Double-click it, then reload the dock and the browser source in OBS.
rem Settings and presets are kept: they live in OBS, not in these files.
rem
rem With git: "git pull". Without: downloads the zip (see dev\update.ps1).
rem Repo and branch below must match lower-thirds\version.js.
setlocal
cd /d "%~dp0"

rem Everything below is one block on purpose: cmd reads a batch file while it
rem runs, and the update may replace this very file.
(
  echo Updating Animated Lower Thirds...
  echo.
  if exist ".git" (
    git pull --ff-only
  ) else (
    powershell -NoProfile -ExecutionPolicy Bypass -File "dev\update.ps1" -Repo "rrolla/Animated-Lower-Thirds" -Branch "feature/disconakts-2026"
  )
  if errorlevel 1 (
    echo.
    echo The update FAILED. See the message above. Nothing needs to be reloaded.
  ) else (
    echo.
    echo Done. In OBS, reload the dock and the browser source.
  )
  pause
  exit /b
)
