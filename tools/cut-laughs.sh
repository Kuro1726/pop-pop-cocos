#!/bin/sh
# Cuts the baby laughter out of the original recording (BigSoundBank.com, CC0, by Joseph Sardin).
# Save https://bigsoundbank.com/UPLOAD/mp3/0980.mp3 into a folder first.
# Usage: sh tools/cut-laughs.sh <folder with the recording>      Needs ffmpeg.
set -e
from="$1"; out="$(dirname "$0")/../assets/resources/audio"
# name, recording, start, length, loudness in LUFS
cut() {
  fade=$(awk "BEGIN{print $4-0.12}")
  level=$(ffmpeg -hide_banner -ss "$3" -t "$4" -i "$from/$2.mp3" -af "highpass=f=180,acompressor=threshold=-22dB:ratio=4:attack=4:release=90,apad=pad_dur=1,ebur128" -f null - 2>&1 | grep "I:" | tail -1 | awk '{print $2}')
  ffmpeg -v error -y -ss "$3" -t "$4" -i "$from/$2.mp3" -af "highpass=f=180,acompressor=threshold=-22dB:ratio=4:attack=4:release=90,volume=$(awk "BEGIN{print $5-($level)}")dB,alimiter=limit=0.9:level=0,afade=t=in:d=0.02,afade=t=out:st=$fade:d=0.12" -ac 1 -ar 44100 -b:a 96k "$out/$1.mp3"
}
# All from one 16 month old being tickled: a chuckle, a longer laugh, and the whole fit of giggles
cut giggle0 0980 0.00 1.05 -14.5
cut giggle1 0980 2.82 0.65 -14.5
cut giggle2 0980 5.36 0.68 -14.5
cut laugh0 0980 0.00 1.86 -13.5
cut laugh1 0980 2.83 1.25 -13.5
cut joy 0980 2.83 3.62 -13.5
