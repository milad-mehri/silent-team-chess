#!/bin/sh
set -eu
mkdir -p /tmp/chessfilm/broadcast-mix
for name in intro opening tactic center finish; do
  ffmpeg -loglevel error -y -i "promo/broadcast-audio/$name.wav" -af "loudnorm=I=-17:TP=-2:LRA=7,aresample=48000,apad=whole_dur=15" -t 15 -ac 2 "/tmp/chessfilm/broadcast-mix/$name.wav"
done
for name in intro opening tactic center finish; do
  printf "file '%s'\n" "/tmp/chessfilm/broadcast-mix/$name.wav"
done > /tmp/chessfilm/broadcast-mix/list.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i /tmp/chessfilm/broadcast-mix/list.txt -c:a pcm_s16le /tmp/chessfilm/broadcast-mix/voice.wav
music=$(find promo -maxdepth 1 -name 'music-30s-*.wav' | head -1)
ffmpeg -loglevel error -y -i /tmp/chessfilm/broadcast-mix/voice.wav -i "$music" -i "$music" -i "$music" -filter_complex "[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.20[a];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.20[b];[3:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.20[c];[a][b]acrossfade=d=1[ab];[ab][c]acrossfade=d=1,afade=t=out:st=73:d=2[m];[0:a][m]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.85:level=0:latency=1[out]" -map '[out]' -t 75 /tmp/chessfilm/broadcast-mix/mix.wav
