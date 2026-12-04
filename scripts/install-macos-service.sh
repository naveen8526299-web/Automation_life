#!/usr/bin/env bash
set -euo pipefail

# Installs Automation Life as a persistent macOS LaunchAgent so it starts
# automatically on login and stays running 24/7 for daily/hourly schedules.
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PLIST_PATH="$HOME/Library/LaunchAgents/com.naveen.automation-life.plist"
NODE_BIN="$(command -v node)"

echo "Building production bundle in ${APP_DIR}..."
cd "$APP_DIR"
npm run build
cp -R .next/static .next/standalone/.next/static

mkdir -p "$HOME/Library/LaunchAgents" "$APP_DIR/data"

cat > "$PLIST_PATH" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.naveen.automation-life</string>
  <key>WorkingDirectory</key>
  <string>${APP_DIR}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${NODE_BIN}</string>
    <string>${APP_DIR}/.next/standalone/server.js</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>NODE_ENV</key>
    <string>production</string>
    <key>TZ</key>
    <string>Asia/Kolkata</string>
    <key>PORT</key>
    <string>3000</string>
    <key>HOSTNAME</key>
    <string>0.0.0.0</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${APP_DIR}/data/server.out.log</string>
  <key>StandardErrorPath</key>
  <string>${APP_DIR}/data/server.err.log</string>
</dict>
</plist>
EOF

launchctl unload "$PLIST_PATH" >/dev/null 2>&1 || true
launchctl load "$PLIST_PATH"
echo "Automation Life service installed and running at http://localhost:3000"
