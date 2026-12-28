#!/bin/sh
# Cuts the baby laughter out of the original recording (BigSoundBank.com, CC0, by Joseph Sardin).
# Save https://bigsoundbank.com/UPLOAD/mp3/0980.mp3 into a folder first.
# Usage: sh tools/cut-laughs.sh <folder with the recording>      Needs ffmpeg.
set -e
from="$1"; out="$(dirname "$0")/../assets/resources/audio"
# name, start, length. Left as recorded (no compressor, which made it sound fake): only the rumble
# is filtered out and the peak brought up to the same ceiling.
cut() {
  chain="highpass=f=120"
  peak=$(ffmpeg -hide_banner -ss "$2" -t "$3" -i "$from/0980.mp3" -af "$chain,volumedetect" -f null - 2>&1 | grep max_volume | awk '{print $5}')
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$from/0980.mp3" -af "$chain,volume=$(awk "BEGIN{print -1-($peak)}")dB,afade=t=in:d=0.02,afade=t=out:st=$(awk "BEGIN{print $3-0.15}"):d=0.15" -ac 1 -ar 44100 -b:a 128k "$out/$1.mp3"
}
# Two whole fits of giggles from one 16 month old being tickled
cut joy0 0.00 3.45
cut joy1 2.83 3.62
