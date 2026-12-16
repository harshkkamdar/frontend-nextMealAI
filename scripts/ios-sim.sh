#!/bin/bash
# Drive real iPhone Safari in the iOS Simulator with AXe (https://github.com/cameroncooke/AXe).
# Needs: axe on PATH, a booted iPhone simulator, hardware keyboard off so the iOS keyboard shows:
#   defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
#   xcrun simctl spawn <udid> defaults write -g AppleKeyboards -array 'en_US@sw=QWERTY;hw=Automatic'
# Safari's page content is not in the plain accessibility tree; `web` lists it as w refs.
#
# Usage: ios-sim.sh open URL | shot NAME | tap X Y | web | press REF | fill REF TEXT (or TEXT on stdin with -) |
#        key CODE | swipe X1 Y1 X2 Y2 | settle [MAXSEC]
# Coordinates are points (402x874 on iPhone 17). Screenshots are scaled to points so pixels = tap coordinates.
U=${SIM_UDID:-$(xcrun simctl list devices booted | grep -oE '[0-9A-F-]{36}' | head -1)}
OUT=${SIM_SHOTS:-./sim-shots}
mkdir -p "$OUT"
snapshot() { axe describe-ui --agent --web --udid "$U" 2>/dev/null; }
cmd=$1; shift
case $cmd in
  open) xcrun simctl openurl "$U" "$1" ;;
  shot)
    f="$OUT/${1:-shot}.png"
    xcrun simctl io "$U" screenshot "$f" >/dev/null 2>&1
    read -r w h < <(axe displays --udid "$U" 2>/dev/null | sed -nE 's/.* ([0-9]+)×([0-9]+) pt.*/\1 \2/p' | head -1)
    sips -z "${h:-874}" "${w:-402}" "$f" --out "$f" >/dev/null
    echo "$f" ;;
  tap) axe tap -x "$1" -y "$2" --udid "$U" >/dev/null ;;
  web) snapshot | python3 -c "import json,sys; [print(r) for r in json.load(sys.stdin)['data']['capture']['rows'] if r.startswith('w')]" ;;
  press)
    sn=$(snapshot | python3 -c "import json,sys; print(json.load(sys.stdin)['data']['capture']['snapshotID'])")
    axe tap --agent --snapshot-id "$sn" --ref "$1" --udid "$U" >/dev/null ;;
  fill)
    sn=$(snapshot | python3 -c "import json,sys; print(json.load(sys.stdin)['data']['capture']['snapshotID'])")
    if [ "$2" = "-" ]; then axe type --agent --snapshot-id "$sn" --ref "$1" --focus --stdin --udid "$U" >/dev/null
    else axe type --agent --snapshot-id "$sn" --ref "$1" --focus "$2" --udid "$U" >/dev/null; fi ;;
  key) axe key "$1" --udid "$U" >/dev/null ;;
  swipe) axe swipe --start-x "$1" --start-y "$2" --end-x "$3" --end-y "$4" --udid "$U" >/dev/null ;;
  settle) # wait until the screen stops changing (simulator page loads can take 30s+)
    prev=""; for ((t = 0; t < ${1:-60}; t += 3)); do
      sleep 3; xcrun simctl io "$U" screenshot "$OUT/.settle.png" >/dev/null 2>&1
      h=$(md5 -q "$OUT/.settle.png"); [ "$h" = "$prev" ] && break; prev=$h
    done ;;
  *) sed -n '2,10p' "$0"; exit 1 ;;
esac
