#!/bin/sh
# Usage: sh mix.sh [output-directory]
# Optional MIX_WAV_DIR holds afterglow.wav, undertow.wav, prism.wav,
# lowlight.wav and firstlight.wav. Otherwise use the bundled MP3s.
# Prism should be the gap-repaired edit, as in the bundled playback MP3.
set -eu
out=${1:-dist}
mkdir -p "$out"
assets="$(cd "$(dirname "$0")" && pwd)/assets"
base="$out/Afterglow-Continuous-Mix"
set --
for track in afterglow undertow prism lowlight firstlight; do
  input="$assets/$track.mp3"
  if [ -n "${MIX_WAV_DIR:-}" ] && [ -f "$MIX_WAV_DIR/$track.wav" ]; then
    input="$MIX_WAV_DIR/$track.wav"
  fi
  set -- "$@" -i "$input"
done
# Correct integrated loudness to about -16.5 LUFS with constant per-track
# gain. Quarter-sine envelopes maintain equal power over eight 128 BPM beats.
ffmpeg -hide_banner -loglevel error -n "$@" -filter_complex '
  [0:a]volume=0.2dB,afade=t=in:d=0.004[a];
  [1:a]volume=-0.6dB[b];
  [2:a]volume=-3.4dB[c];
  [3:a]volume=-4.2dB[d];
  [4:a]volume=-1.4dB,afade=t=out:st=119.3:d=0.7[e];
  [a][b]acrossfade=d=3.75:c1=qsin:c2=qsin[ab];
  [ab][c]acrossfade=d=3.75:c1=qsin:c2=qsin[abc];
  [abc][d]acrossfade=d=3.75:c1=qsin:c2=qsin[abcd];
  [abcd][e]acrossfade=d=3.75:c1=qsin:c2=qsin[mix]' \
  -map '[mix]' -c:a pcm_s16le -ar 48000 -ac 2 "$base.wav"
ffmpeg -hide_banner -loglevel error -n -i "$base.wav" \
  -metadata title='Afterglow • Continuous Mix' -codec:a libmp3lame -q:a 2 "$base.mp3"
for file in "$base.wav" "$base.mp3"; do
  ffprobe -v error -show_entries format=duration,size -of compact "$file"
  ffmpeg -hide_banner -i "$file" -af volumedetect -f null - 2>&1 | grep 'max_volume:'
done
