#!/bin/bash
# Double-click me to share Paintball Arena with people on the same Wi-Fi!
# Keep this window open while people play. Close it (or press Ctrl+C) to stop sharing.
cd "$(dirname "$0")"
PORT=8080
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
clear
echo ""
echo "  🎯  PAINTBALL ARENA is being shared on your Wi-Fi!"
echo ""
echo "  Tell your friends to open this in their browser:"
echo ""
echo "      👉  http://${IP:-YOUR-COMPUTER-IP}:$PORT"
echo ""
echo "  (They have to be on the same Wi-Fi as you.)"
echo "  Keep this window open while you play. Close it to stop sharing."
echo ""
python3 -m http.server $PORT --bind 0.0.0.0 2>&1 | grep -v " 200 -\| 304 -"
