#!/bin/sh
# Builds the web version from the command line.  Usage: sh tools/build.sh [debug]
CREATOR="${COCOS_CREATOR:-/c/ProgramData/cocos/editors/Creator/3.8.8/CocosCreator.exe}"
ROOT="$(cd "$(dirname "$0")/.." && pwd -W 2>/dev/null || pwd)"
"$CREATOR" --project "$ROOT" --build "platform=web-mobile;debug=$([ -n "$1" ] && echo true || echo false)" > "$ROOT/temp/build.log" 2>&1
code=$?
# Creator reports success as 36
[ $code -eq 36 ] && code=0
echo "build # Creator names the page after the engine
[ $code -eq 0 ] && sed -i 's#<title>.*</title>#<title>Pop Pop!</title>#' "$ROOT/build/web-mobile/index.html"
exit $code"; grep -iE "\[(error|Error)\]|SyntaxError: C.*assets|error:.*assets" "$ROOT/temp/build.log" | head -10
# Creator names the page after the engine
[ $code -eq 0 ] && sed -i 's#<title>.*</title>#<title>Pop Pop!</title>#' "$ROOT/build/web-mobile/index.html"
exit $code
