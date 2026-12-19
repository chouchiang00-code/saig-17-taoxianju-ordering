@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0"
set "TAO_LINK_DIR="
node -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 (
  echo 请先安装 Node.js 24 后重试。
  pause
  popd
  exit /b 1
)
node server.js --open %*
set "result=%errorlevel%"
if not "%result%"=="0" pause
popd
exit /b %result%
