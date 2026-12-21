import { ProxyConfig } from '../types';

export type SetupOs = 'windows' | 'macos' | 'linux';

export function getLauncherFilename(os: SetupOs): string {
  switch (os) {
    case 'windows':
      return 'setup_and_run.bat';
    case 'macos':
      return 'Start_LocalProxy.command';
    case 'linux':
      return 'start_local_proxy.sh';
  }
}

export function generateLauncherScript(os: SetupOs, config: ProxyConfig): string {
  const cfgName = config.configFileName.trim() || 'proxy_config.json';
  const host = config.host || '127.0.0.1';
  const port = config.port;

  if (os === 'windows') {
    return `@echo off
setlocal
title LocalProxy (${host}:${port})
cd /d "%~dp0"

echo ==============================================================
echo   LocalProxy Setup ^& Launcher for Windows
echo   Target: http://${host}:${port}  (HTTP / HTTPS / SOCKS5)
echo ==============================================================
echo.

where py >nul 2>nul
if %errorlevel%==0 (
  set "PY_CMD=py -3"
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    set "PY_CMD=python"
  ) else (
    echo [ERROR] Python 3 was not found on this PC.
    echo Download Python 3.9+ from https://www.python.org/downloads/
    echo Be sure to check "Add Python to PATH" during installation.
    echo.
    pause
    exit /b 1
  )
)

if not exist "local_proxy.py" (
  echo [ERROR] local_proxy.py is missing from this folder.
  echo Place setup_and_run.bat, local_proxy.py, and ${cfgName} together.
  echo.
  pause
  exit /b 1
)

echo [OK] Python detected (%PY_CMD%)
if exist "${cfgName}" (
  echo [OK] Loading configuration from ${cfgName}
  %PY_CMD% local_proxy.py --config "${cfgName}"
) else (
  echo [INFO] ${cfgName} not found. Starting with built-in defaults.
  %PY_CMD% local_proxy.py --port ${port}
)

echo.
echo LocalProxy stopped.
pause
`;
  }

  if (os === 'macos') {
    return `#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "=============================================================="
echo "  LocalProxy Setup & Launcher for macOS"
echo "  Target: ${host}:${port}  (HTTP / HTTPS / SOCKS5)"
echo "=============================================================="
echo

if ! command -v python3 >/dev/null 2>&1; then
  echo "[ERROR] Python 3 was not found on this Mac."
  echo "Install it via https://www.python.org/downloads/ or run: brew install python"
  read -r -p "Press Enter to close..." _
  exit 1
fi

if [[ ! -f "local_proxy.py" ]]; then
  echo "[ERROR] local_proxy.py is missing from this folder."
  echo "Keep Start_LocalProxy.command, local_proxy.py, and ${cfgName} together."
  read -r -p "Press Enter to close..." _
  exit 1
fi

echo "[OK] $(python3 --version) detected"
if [[ -f "${cfgName}" ]]; then
  echo "[OK] Loading configuration from ${cfgName}"
  python3 local_proxy.py --config "${cfgName}"
else
  echo "[INFO] ${cfgName} not found. Starting with built-in defaults."
  python3 local_proxy.py --port "${port}"
fi
`;
  }

  return `#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "=============================================================="
echo "  LocalProxy Setup & Launcher for Linux"
echo "  Target: ${host}:${port}  (HTTP / HTTPS / SOCKS5)"
echo "=============================================================="
echo

if ! command -v python3 >/dev/null 2>&1; then
  echo "[ERROR] Python 3 was not found on this computer."
  echo "Install it with your package manager (e.g. sudo apt install python3)."
  exit 1
fi

if [[ ! -f "local_proxy.py" ]]; then
  echo "[ERROR] local_proxy.py is missing from this folder."
  echo "Keep start_local_proxy.sh, local_proxy.py, and ${cfgName} together."
  exit 1
fi

echo "[OK] $(python3 --version) detected"
if [[ -f "${cfgName}" ]]; then
  echo "[OK] Loading configuration from ${cfgName}"
  exec python3 local_proxy.py --config "${cfgName}"
else
  echo "[INFO] ${cfgName} not found. Starting with built-in defaults."
  exec python3 local_proxy.py --port "${port}"
fi
`;
}
