set -eu
voice=$1
ffmpeg -loglevel error -y -i /tmp/chessfilm/wide.mp4 -i "$voice" -i promo/music-*.wav -i /tmp/chessfilm/widefx.wav -filter_complex "[1:a]loudnorm=I=-16:TP=-2:LRA=7,aresample=48000,apad=whole_dur=30[v];[2:a]loudnorm=I=-29:TP=-8:LRA=8,aresample=48000,volume='if(between(t,15.1,16.75),0,1)':eval=frame,afade=t=out:st=29.6:d=0.4[m];[3:a]volume=0.29[f];[v][m][f]amix=inputs=3:normalize=0,alimiter=limit=0.80:level=0:latency=1[out]" -map 0:v -map '[out]' -c:v copy -c:a aac -b:a 192k -t 30 -movflags +faststart /tmp/chessfilm/narrated.mp4
