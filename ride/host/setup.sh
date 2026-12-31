#!/bin/sh
# Keeps the hosted copy running on this Mac: at login, and again if it stops. Then gives it a private Tailscale address.
# Undo with: host/setup.sh off
set -e
cd "$(dirname "$0")/.."; NAME=local.snow.host; PORT=5290; OUT=8444; LIST="$HOME/Library/LaunchAgents/$NAME.plist"; ME="gui/$(id -u)"
if [ "$1" = off ]; then launchctl bootout "$ME/$NAME" 2>/dev/null || true; rm -f "$LIST"; tailscale serve --https=$OUT off; echo "Off"; exit; fi
[ -f live/index.html ] || npm run release
NODE=$(command -v node)
cat > "$LIST" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$NAME</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$PWD/host/serve.mjs</string></array>
  <key>EnvironmentVariables</key><dict><key>PORT</key><string>$PORT</string></dict>
  <key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>15</integer>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/snow-host.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/snow-host.log</string>
</dict></plist>
P
plutil -lint -s "$LIST"
launchctl bootout "$ME/$NAME" 2>/dev/null && sleep 1 || true
launchctl bootstrap "$ME" "$LIST"
tailscale serve --bg --https=$OUT "http://127.0.0.1:$PORT"
