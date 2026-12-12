@echo off
setlocal
title MyTube - GitHub Sync
cd /d "%~dp0"
echo ==========================================
echo          MYTUBE - GITHUB SYNC
echo ==========================================
git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
  echo ERROR: This folder is not a Git repository.
  echo First clone your GitHub repository into this folder,
  echo or run this file from inside the cloned project.
  pause
  exit /b 1
)
echo.
git status --short
echo.
set /p MSG=Enter update description (blank = "Update MyTube"):
if "%MSG%"=="" set MSG=Update MyTube
git add .
git commit -m "%MSG%"
if errorlevel 1 (
  echo.
  echo No new changes to commit, or commit failed.
)
git push
if errorlevel 1 (
  echo.
  echo Push failed. Check your GitHub login, remote URL and branch.
  pause
  exit /b 1
)
echo.
echo Sync completed.
pause
