from pathlib import Path
import subprocess, re, json
work=Path("/tmp/chessfilm/male-review")
def run(args):
 subprocess.run(["ffmpeg","-v","error","-y",*map(str,args)],check=True)
for start in range(0,240,20):
 run(["-i",f"promo/scripted-audio/darnell-{start}.wav","-af","loudnorm=I=-17:TP=-2:LRA=7,aresample=48000,apad=whole_dur=20","-t","20","-ac","2",work/f"team-level-{start}.wav"])
(work/"team-list.txt").write_text("".join(f"file '{work}/team-level-{t}.wav'\n" for t in range(0,240,20)))
run(["-f","concat","-safe","0","-i",work/"team-list.txt","-af","apad=whole_dur=240.5","-t","240.5",work/"team-voice.wav"])
music=next(Path("promo").glob("music-30s-*.wav"))
run(["-i",work/"team-voice.wav","-stream_loop","-1","-i",music,"-filter_complex","[1:a]aresample=48000,volume=0.12,afade=t=out:st=237:d=3.5[m];[0:a][m]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.85:level=0:latency=1[a]","-map","[a]","-t","240.5",work/"team-mix.wav"])
md=Path("promo/teamwork-narration.md").read_text()
lines=[(int(m)*60+int(s),text) for m,s,text in re.findall(r'\*\*(\d+):(\d+).*?\*\* (.*)',md)]
(work/"captions.json").write_text(json.dumps([[t,lines[i+1][0] if i+1<len(lines) else 240.5,"PAUSED" if t in [28,49,70,90,138,223] else "",line] for i,(t,line) in enumerate(lines)]))
