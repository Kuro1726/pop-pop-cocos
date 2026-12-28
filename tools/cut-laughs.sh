#!/bin/sh
# Cuts the children's laughter out of the original recordings (BigSoundBank.com, CC0, by Joseph Sardin).
# Save https://bigsoundbank.com/UPLOAD/mp3/<number>.mp3 for 0980, 1418, 1420 and 1660 into a folder first.
# Usage: sh tools/cut-laughs.sh <folder with the recordings>      Needs ffmpeg.
set -e
from="$1"; out="$(dirname "$0")/../assets/resources/audio"
# name, recording, start, length, loudness in LUFS
cut() {
  fade=$(awk "BEGIN{print $4-0.12}")
  level=$(ffmpeg -hide_banner -ss "$3" -t "$4" -i "$from/$2.mp3" -af "highpass=f=180,apad=pad_dur=1,ebur128" -f null - 2>&1 | grep "I:" | tail -1 | awk '{print $2}')
  ffmpeg -v error -y -ss "$3" -t "$4" -i "$from/$2.mp3" -af "highpass=f=180,volume=$(awk "BEGIN{print $5-($level)}")dB,alimiter=limit=0.9:level=0,afade=t=in:d=0.02,afade=t=out:st=$fade:d=0.12" -ac 1 -ar 44100 -b:a 96k "$out/$1.mp3"
}
# A chuckle, a real laugh, and two children together
cut giggle0 0980 0.00 1.05 -14.5
cut giggle1 0980 2.82 0.65 -14.5
cut giggle2 0980 5.36 0.68 -14.5
cut laugh0 1418 1.18 1.42 -13.5
cut laugh1 1420 0.18 1.46 -13.5
cut joy 1660 0.08 3.60 -13.5
