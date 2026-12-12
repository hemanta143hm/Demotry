#!/bin/bash
# ==============================================================================
# KIST DIGITAL COLLEGE PORTAL PRO — TERMUX:BOOT STORAGE NODE AUTOSTART SCRIPT
# ==============================================================================
# Instructions for Android Autostart on Device Boot:
# 1. Install "Termux:Boot" from F-Droid.
# 2. Open the Termux:Boot app once from your launcher.
# 3. In Termux, run:
#      mkdir -p ~/.termux/boot
#      cp /path/to/Konark-Institute-Website/termux-boot/start-kist-storage-boot.sh ~/.termux/boot/
#      chmod +x ~/.termux/boot/start-kist-storage-boot.sh
# 4. Disable Battery Optimization:
#      Android Settings -> Apps -> Termux -> Battery -> Unrestricted
#      Android Settings -> Apps -> Termux:Boot -> Battery -> Unrestricted
# ==============================================================================

# 1. Acquire Android CPU Wake Lock to prevent phone sleep
if command -v termux-wake-lock >/dev/null 2>&1; then
  termux-wake-lock
  echo "[$(date)] Termux CPU wake lock acquired for storage node."
fi

# 2. Wait up to 60 seconds for Wi-Fi or Cellular network initialization
echo "[$(date)] Waiting for network connection..."
for i in {1..30}; do
  if ping -c 1 8.8.8.8 >/dev/null 2>&1 || ping -c 1 1.1.1.1 >/dev/null 2>&1; then
    echo "[$(date)] Network is active."
    break
  fi
  sleep 2
done

# 3. Locate KIST Project Directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR=""

if [ -f "$SCRIPT_DIR/../start-kist-storage.sh" ]; then
  PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
elif [ -d "$HOME/Konark-Institute-Website" ]; then
  PROJECT_DIR="$HOME/Konark-Institute-Website"
elif [ -d "$HOME/storage/shared/Konark-Institute-Website" ]; then
  PROJECT_DIR="$HOME/storage/shared/Konark-Institute-Website"
fi

if [ -n "$PROJECT_DIR" ] && [ -f "$PROJECT_DIR/start-kist-storage.sh" ]; then
  echo "[$(date)] Launching KIST Storage Node from $PROJECT_DIR..."
  cd "$PROJECT_DIR"
  "$PROJECT_DIR/start-kist-storage.sh" --supervisor >> "$PROJECT_DIR/logs/storage-boot.log" 2>&1
  
  # Also start Cloudflare tunnel if configured
  if [ -f "$PROJECT_DIR/start-kist-storage-public.sh" ]; then
    sleep 3
    "$PROJECT_DIR/start-kist-storage-public.sh" >> "$PROJECT_DIR/logs/storage-boot.log" 2>&1 || true
  fi
else
  echo "[$(date)] [ERROR] Could not locate KIST Portal project directory."
fi
