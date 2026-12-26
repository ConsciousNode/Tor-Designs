#!/bin/bash
# scribus_open.sh in.idml out.json : open in Scribus (an independent IDML reader) and dump geometry; accepts font substitution
export XDG_RUNTIME_DIR=/tmp/xrt; mkdir -p -m700 $XDG_RUNTIME_DIR; D=:$((80+RANDOM%900)); here=$(dirname $(realpath $0))
Xvfb $D -screen 0 1200x900x24 >/dev/null 2>&1 & X=$!; sleep .7
( while kill -0 $X 2>/dev/null; do DISPLAY=$D xdotool key Return 2>/dev/null; sleep .4; done ) & K=$!
rm -f "$2"; SRC=$(realpath "$1") DST="$2" DISPLAY=$D timeout 60 scribus -g -ns -py $here/scribus_dump.py >/tmp/scribus.log 2>&1
kill $K $X 2>/dev/null; [ -s "$2" ]
