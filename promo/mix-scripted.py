from pathlib import Path
import json
import subprocess

root = Path("promo/scripted-audio")
tmp = Path("/tmp/chessfilm/scripted-mix")
tmp.mkdir(parents=True, exist_ok=True)
script = json.loads(Path("promo/scripted-narration.json").read_text())
def run(args):
    subprocess.run(["ffmpeg","-v","error","-y",*map(str,args)],check=True)

def timestamp(seconds):
    minutes, seconds = divmod(seconds,60)
    return f"00:{int(minutes):02d}:{seconds:06.3f}"

captions = ["WEBVTT", ""]
for i, lines in enumerate(script):
    for start, end, words in lines:
        captions.extend([f"{timestamp(i*19.5+start)} --> {timestamp(i*19.5+end)}", words, ""])
Path("public/media/scripted-match-review.vtt").write_text("\n".join(captions))
# Match the pitch and loudness of the existing recordings at the joins.
# Keep the original recordings and the 19.5-second scene timings.
pitch = [1, 0.93, 1, 1, 0.79, 1, 0.95, 1, 1, 0.88, 1]
for i, ratio in enumerate(pitch):
    source = root / f"rules-{i}.wav"
    effects = f"asetrate={round(48000*ratio)},aresample=48000,atempo={1/ratio},loudnorm=I=-17:TP=-2:LRA=7,aresample=48000,apad=whole_dur=19.5"
    run(["-i", source, "-af", effects, "-ac", "2", "-t", "19.5", tmp / f"level-{i}.wav"])
(tmp/"list.txt").write_text("".join(f"file '{tmp}/level-{i}.wav'\n" for i in range(len(script))))
run(["-f","concat","-safe","0","-i",tmp/"list.txt","-af","loudnorm=I=-17:TP=-2:LRA=7,aresample=48000","-ac","2",tmp/"voice.wav"])
music=next(Path("promo").glob("music-30s-*.wav"))
run(["-i",tmp/"voice.wav","-stream_loop","-1","-i",music,"-filter_complex","[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.12,afade=t=out:st=211.5:d=3[m];[0:a][m]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.85:level=0:latency=1[out]","-map","[out]","-t","214.5",tmp/"mix.wav"])
