@echo off
chcp 65001 >nul
rem 双击运行入口：调用同目录的 deploy-android.ps1
rem 可用参数原样透传，例如：deploy-android.cmd -ApiBase https://api.tctalk.cn -NoLaunch
setlocal
set SCRIPT=%~dp0deploy-android.ps1

where pwsh >nul 2>nul
if %errorlevel%==0 (
    pwsh -NoLogo -ExecutionPolicy Bypass -File "%SCRIPT%" %*
) else (
    powershell -NoLogo -ExecutionPolicy Bypass -File "%SCRIPT%" %*
)

echo.
pause
