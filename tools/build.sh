#!/bin/sh
# Builds the web version from the command line.  Usage: sh tools/build.sh [debug]
CREATOR="${COCOS_CREATOR:-/c/ProgramData/cocos/editors/Creator/3.8.8/CocosCreator.exe}"
ROOT="$(cd "$(dirname "$0")/.." && pwd -W 2>/dev/null || pwd)"
[ -n "$1" ] && debug=true || debug=false
"$CREATOR" --project "$ROOT" --build "platform=web-mobile;debug=$debug" > "$ROOT/temp/build.log" 2>&1
code=$?
# Creator reports success as 36
[ $code -eq 36 ] && code=0
echo "build exit $code"
if [ $code -ne 0 ]; then grep -iE "error" "$ROOT/temp/build.log" | head -10; exit $code; fi
node "$ROOT/tools/finish-web.mjs"
