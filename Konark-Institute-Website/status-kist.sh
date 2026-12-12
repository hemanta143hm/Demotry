#!/bin/bash
# ==============================================================================
# KIST DIGITAL COLLEGE PORTAL PRO — MOBILE TERMUX SERVER STATUS SCRIPT
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

PID_FILE="$SCRIPT_DIR/.kist.pid"
LOG_FILE="$SCRIPT_DIR/logs/kist-server.log"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# Source .env for PORT
if [ -f "$SCRIPT_DIR/.env" ]; then
  PORT=$(grep -E '^PORT=' "$SCRIPT_DIR/.env" | cut -d '=' -f 2 | tr -d ' "')
fi
PORT="${PORT:-10000}"

echo -e "${CYAN}${BOLD}"
echo "=================================================================="
echo "    KIST DIGITAL COLLEGE PORTAL — SERVER STATUS CHECK             "
echo "=================================================================="
echo -e "${NC}"

SERVER_RUNNING=0
PID=""

if [ -f "$PID_FILE" ]; then
  PID=$(cat "$PID_FILE" 2>/dev/null || true)
  if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
    SERVER_RUNNING=1
  fi
fi

if [ "$SERVER_RUNNING" -eq 1 ]; then
  echo -e "Process Status:    ${GREEN}${BOLD}RUNNING ●${NC}"
  echo -e "Process ID (PID):  ${CYAN}${PID}${NC}"

  # Memory usage
  if command -v ps >/dev/null 2>&1; then
    RSS_KB=$(ps -p "$PID" -o rss= 2>/dev/null | tr -d ' ' || true)
    if [ -n "$RSS_KB" ]; then
      RSS_MB=$((RSS_KB / 1024))
      echo -e "Memory Usage:      ${RSS_MB} MB"
    fi
  fi

  # Port binding check
  echo -e "HTTP Port:         ${PORT}"
  echo -e "Local Access:      ${GREEN}http://localhost:${PORT}${NC}"

  # Detect Wi-Fi IP
  LOCAL_IP=""
  if command -v ip >/dev/null 2>&1; then
    LOCAL_IP=$(ip -4 addr show 2>/dev/null | grep -oP '(?<=inet\s)\d+(\.\d+){3}' | grep -v '127.0.0.1' | head -n 1 || true)
  elif command -v ifconfig >/dev/null 2>&1; then
    LOCAL_IP=$(ifconfig 2>/dev/null | grep -Eo 'inet (addr:)?([0-9]*\.){3}[0-9]*' | grep -Eo '([0-9]*\.){3}[0-9]*' | grep -v '127.0.0.1' | head -n 1 || true)
  fi
  if [ -n "$LOCAL_IP" ]; then
    echo -e "Wi-Fi Access:      ${GREEN}http://${LOCAL_IP}:${PORT}${NC}"
  fi

  # Health Check Probe
  if command -v curl >/dev/null 2>&1; then
    HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:${PORT}/health" --max-time 3 2>/dev/null || true)
    if [ "$HTTP_CODE" == "200" ]; then
      echo -e "Health Probe:      ${GREEN}200 OK (Healthy)${NC}"
    else
      echo -e "Health Probe:      ${YELLOW}HTTP ${HTTP_CODE}${NC}"
    fi
  fi
else
  echo -e "Process Status:    ${RED}${BOLD}STOPPED ○${NC}"
  echo -e "To start server:   ${CYAN}./start-kist.sh${NC}"
fi

echo -e "\n${BOLD}Storage Repository:${NC}"
STORAGE_DIR="$SCRIPT_DIR/storage"
if [ -d "$STORAGE_DIR" ]; then
  TOTAL_FILES=$(find "$STORAGE_DIR" -type f 2>/dev/null | wc -l || echo 0)
  echo -e "  Root Directory:  ${CYAN}${STORAGE_DIR}${NC}"
  echo -e "  Total Stored:    ${TOTAL_FILES} files"
  if command -v du >/dev/null 2>&1; then
    TOTAL_SIZE=$(du -sh "$STORAGE_DIR" 2>/dev/null | cut -f1 || echo "0B")
    echo -e "  Storage Size:    ${TOTAL_SIZE}"
  fi
else
  echo -e "  ${YELLOW}Storage directory not created yet. It will be initialized on first run.${NC}"
fi

echo -e "\n${BOLD}Recent Server Logs:${NC}"
if [ -f "$LOG_FILE" ]; then
  tail -n 10 "$LOG_FILE"
else
  echo "  No log entries recorded yet."
fi
echo "=================================================================="
