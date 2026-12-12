#!/bin/bash
# ==============================================================================
# KIST DIGITAL COLLEGE PORTAL PRO — STORAGE NODE STATUS CHECKER
# ==============================================================================
# Inspects health, process status, file counts, and disk usage for storage node.
# ==============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$SCRIPT_DIR/.kist-storage.pid"
SUPERVISOR_PID_FILE="$SCRIPT_DIR/.kist-storage.supervisor.pid"
LOG_FILE="$SCRIPT_DIR/logs/kist-storage.log"

# Color Codes
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${CYAN}${BOLD}"
echo "=================================================================="
echo "    KIST DIGITAL COLLEGE PORTAL — STORAGE NODE STATUS            "
echo "=================================================================="
echo -e "${NC}"

STORAGE_PORT=10001
STORAGE_ROOT="./storage"

if [ -f "$SCRIPT_DIR/.env" ]; then
  STORAGE_PORT=$(grep -E '^STORAGE_PORT=' "$SCRIPT_DIR/.env" | cut -d '=' -f2 | tr -d ' "\r' || echo "10001")
  ROOT_VAL=$(grep -E '^STORAGE_ROOT=' "$SCRIPT_DIR/.env" | cut -d '=' -f2 | tr -d ' "\r' || echo "./storage")
  [ -n "$ROOT_VAL" ] && STORAGE_ROOT="$ROOT_VAL"
fi

# 1. Process Check
NODE_RUNNING=0
if [ -f "$PID_FILE" ]; then
  PID=$(cat "$PID_FILE" 2>/dev/null || true)
  if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
    NODE_RUNNING=1
    echo -e "Process Status:    ${GREEN}${BOLD}RUNNING${NC} (PID: $PID)"
  else
    echo -e "Process Status:    ${RED}${BOLD}STOPPED${NC} (Stale PID: $PID)"
  fi
else
  echo -e "Process Status:    ${YELLOW}${BOLD}NOT RUNNING${NC}"
fi

# 2. Supervisor Check
if [ -f "$SUPERVISOR_PID_FILE" ]; then
  SPID=$(cat "$SUPERVISOR_PID_FILE" 2>/dev/null || true)
  if [ -n "$SPID" ] && kill -0 "$SPID" 2>/dev/null; then
    echo -e "Supervisor:        ${GREEN}ACTIVE${NC} (PID: $SPID)"
  fi
fi

# 3. HTTP Health Check
echo -e "\n${BOLD}Storage Health Endpoint:${NC}"
HEALTH_URL="http://127.0.0.1:$STORAGE_PORT/storage/health"
if command -v curl >/dev/null 2>&1; then
  HTTP_RES=$(curl -s -m 3 "$HEALTH_URL" 2>/dev/null || true)
  if [ -n "$HTTP_RES" ]; then
    echo -e "  Endpoint:        ${GREEN}$HEALTH_URL${NC}"
    echo -e "  Response:        ${GREEN}$HTTP_RES${NC}"
  else
    echo -e "  Endpoint:        ${RED}$HEALTH_URL (No response or node offline)${NC}"
  fi
else
  echo "  (curl is not available to test endpoint)"
fi

# 4. Storage Directory Stats
echo -e "\n${BOLD}Storage Hierarchy & Usage:${NC}"
echo -e "  Root Directory:  ${CYAN}$STORAGE_ROOT${NC}"

if [ -d "$STORAGE_ROOT" ]; then
  TOTAL_FILES=0
  TOTAL_SIZE=0
  CATEGORIES=("study-materials" "assignment-submissions" "notices" "admission" "profiles" "branding" "library" "placement" "scholarships" "events" "chat" "projects" "internships" "discussions" "general")

  for cat in "${CATEGORIES[@]}"; do
    CAT_DIR="$STORAGE_ROOT/$cat"
    if [ -d "$CAT_DIR" ]; then
      FCOUNT=$(find "$CAT_DIR" -type f 2>/dev/null | wc -l || echo 0)
      if [ "$FCOUNT" -gt 0 ]; then
        SIZE_HUMAN=$(du -sh "$CAT_DIR" 2>/dev/null | cut -f1 || echo "0B")
        echo -e "    • ${CYAN}$cat${NC}: $FCOUNT file(s) ($SIZE_HUMAN)"
      fi
      TOTAL_FILES=$((TOTAL_FILES + FCOUNT))
    fi
  done
  ROOT_TOTAL_SIZE=$(du -sh "$STORAGE_ROOT" 2>/dev/null | cut -f1 || echo "0B")
  echo -e "  Total Stored:    ${GREEN}${BOLD}$TOTAL_FILES file(s) ($ROOT_TOTAL_SIZE)${NC}"
else
  echo -e "  ${YELLOW}Directory $STORAGE_ROOT does not exist yet.${NC}"
fi

# 5. Cloudflare Tunnel Status
echo -e "\n${BOLD}Public Connectivity:${NC}"
CF_PID_FILE="$SCRIPT_DIR/.cloudflare-storage-tunnel.pid"
if [ -f "$CF_PID_FILE" ]; then
  CF_PID=$(cat "$CF_PID_FILE" 2>/dev/null || true)
  if [ -n "$CF_PID" ] && kill -0 "$CF_PID" 2>/dev/null; then
    echo -e "  Cloudflare Tunnel: ${GREEN}${BOLD}RUNNING${NC} (PID: $CF_PID)"
  else
    echo -e "  Cloudflare Tunnel: ${YELLOW}STOPPED${NC}"
  fi
else
  echo -e "  Cloudflare Tunnel: ${YELLOW}NOT ACTIVE${NC}"
fi

# 6. Local Network IP
if command -v ifconfig >/dev/null 2>&1; then
  LOCAL_IP=$(ifconfig 2>/dev/null | grep -Eo 'inet (addr:)?([0-9]*\.){3}[0-9]*' | grep -Eo '([0-9]*\.){3}[0-9]*' | grep -v '127.0.0.1' | head -n 1 || echo "")
elif command -v ip >/dev/null 2>&1; then
  LOCAL_IP=$(ip route get 1 2>/dev/null | awk '{print $NF;exit}' || echo "")
fi

if [ -n "$LOCAL_IP" ]; then
  echo -e "  Local Network IP:  ${CYAN}http://$LOCAL_IP:$STORAGE_PORT/storage/health${NC}"
fi

# 7. Architecture Overview
echo -e "\n${BOLD}Architecture Overview:${NC}"
echo -e "  Main Server:       ${CYAN}Render${NC} (Hosts KIST Portal, APIs, Live Chat, Auth)"
echo -e "  Database:          ${CYAN}MongoDB Atlas${NC} (Academic records, users, notices, submissions)"
echo -e "  File Storage Node: ${CYAN}Termux Android Phone / Remote Server${NC} (Port $STORAGE_PORT)"

echo -e "\n=================================================================="
