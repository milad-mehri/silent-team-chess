# Broadcast review

The 75-second widescreen review uses the first 16 plies of a real all-AI match captured through the local website. Status quotes and team waits come from the capture. The match was still in progress at the end of the excerpt.

The captured frames are in broadcast-game.json.gz. The compact replay data is in broadcast-moves.json. Narration WAVs and matching Sound continuation files are in broadcast-audio. The public export and captions are in public/media.

To rebuild from the captured data, run from the project root with ffmpeg installed.

    node promo/prepare-broadcast.mjs
    node promo/broadcast.cjs
    sh promo/mix-broadcast.sh
    ffmpeg -y -i /tmp/chessfilm/broadcast-silent.mp4 -i /tmp/chessfilm/broadcast-mix/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -t 75 -movflags +faststart public/media/broadcast-review.mp4

The capture script starts a new all-AI room on the running website and makes real model requests. Rebuilding the existing video does not require new model calls.
