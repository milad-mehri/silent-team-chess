"""Build an annotated replay with pauses at decisions, using the existing voice track."""
from pathlib import Path
import json
import re
import subprocess

base = Path("/tmp/chessfilm/rules")
work = Path("/tmp/chessfilm/male-review")
times = json.loads(Path("promo/scripted-timing.json").read_text())
# The start of each hold is a completed move. No game time passes here.
holds = {28: 3, 46: 5, 62: 4, 78: 5, 121: 3, 203: 4}
def at(t):
    return t + sum(length for start,length in holds.items() if start <= t)

def before(t):
    return at(t)-holds.get(t,0)

rows = []
def add(path, frames):
    rows.extend([f"file '{path}'","option framerate 20",f"duration {frames/20:.2f}"])

for i,end in enumerate(times):
    start = times[i-1] if i else 11
    for tick in range(end-start):
        count = 20
        if tick == 0:
            count += 20 * (holds.get(start,0) if i else start)
        if tick == end-start-1:
            count -= 8
        add(base/f"{i}-{tick}.png", count)
    for frame in range(1,9):
        add(base/f"{i:02}-m{frame}.png", 1)
last = base / "55-0.png"
add(last, 130)
rows.append(f"file '{last}'")
(work / "paused-board.txt").write_text("\n".join(rows)+"\n")
# Anchor each clip to a visible action. Split the two-move calls at natural pauses.
calls = [
    (0, 3.65, 0), (4, 7.6, 4), (9, 12.55, 9), (20,23.2,20),
    (26,31.05,27.3),
    (41,43.46,40.5), (43.46,45.71,44.1),
    (52,56,51.8),
    (60,64.5,59.35), (66,69.7,62.25),
    (98,100.52,97.6), (103,105.75,102.65), (110,114.15,110.05),
    (144,146.5,143.75), (149,151.59,147), (151.59,153.75,152.92),
    (156,158.25,155.9), (158.25,160.8,158.2),
    (185,187.56,184.7), (187.56,190.65,187.3),
    (191,195.49,190.6), (207,209.83,208.05), (211,213.7,211.1),
]
# Replay the existing question at the moment White must wait.
calls.append((9,12.55,78.55))
calls.sort(key=lambda row:row[2])
duration = at(216.5)
def render_audio():
    filters = []
    labels = []
    previous_end = 0
    for i,(start,end,anchor) in enumerate(calls):
        offset = at(anchor)
        length = end-start
        if offset < previous_end:
            raise ValueError(f"overlapping voice at {anchor}")
        previous_end = offset+length
        name = f"v{i}"
        filters.append(f"[0:a]atrim=start={start}:end={end},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={length-0.018}:d=0.018,adelay={round(offset*1000)}:all=1[{name}]")
        labels.append(f"[{name}]")
    filters.append(f"[1:a]aresample=48000,volume=0.14,afade=t=out:st={duration-3.5}:d=3.5[bed]")
    filters.append("".join(labels)+f"[bed]amix=inputs={len(labels)+1}:normalize=0:duration=longest,alimiter=limit=0.85:level=0:latency=1[out]")
    subprocess.run(["ffmpeg","-v","error","-y","-i",work/"voice.wav","-stream_loop","-1","-i",next(Path("promo").glob("music-30s-*.wav")),"-filter_complex",";".join(filters),"-map","[out]","-t",str(duration),work/"paused-mix.wav"],check=True)

notes = {
    0: "You can only move your own piece.",
    7: "No talking. One clock per team.",
    12: "Whoever moves first ends the turn for everyone.",
    20: "Black’s knight is ready. Will it get a turn?",
    28: "Black’s knight must wait for the next turn.",
    34: "Can Black’s knight move this time?",
    37: "The queen moves again. Both knights are still at home.",
    42: "The queen takes a third turn.",
    46: "White’s rook is ready to attack.",
    53: "White’s rook attacks. Who can help the queen?",
    56: "The queen moves again. Black’s other players can only watch.",
    62: "White has developed both knights and both bishops.",
    70: "Black’s pawn finally gets a turn. Can it save the queen?",
    78: "The clock starts again. Will White give the bishop time?",
    83: "Five seconds gone. White’s clock keeps ticking.",
    88: "Ten seconds of waiting pay off. The bishop takes the queen.",
    96: "Black’s knight finally moves. White’s knight is already attacking.",
    104: "Only a move that saves the king can end Black’s turn.",
    111: "White’s other knight sees a fork. Will a teammate move first?",
    118: "Now the knight has its chance.",
    121: "Black must save the king.",
    126: "The king moves. White’s team has to give the knight time again.",
    131: "The knight takes the rook. Two turns of patience pay off.",
    137: "White has time to wait. But every second comes off the whole team’s clock.",
    145: "The pawns trade. Now the queen has a path into the game.",
    151: "White’s queen gets a turn. Black’s bishop gives check.",
    157: "White’s king answers the check. The team’s turn is over.",
    164: "White’s rook takes the open file. Can the queen find a better move next turn?",
    173: "Can White’s queen take the bishop?",
    179: "Black blocks the check. White’s rook takes c8.",
    185: "Black’s rook checks. White’s king has to find a safe square.",
    191: "White’s queen is closing in. Black’s rook can still delay her.",
    198: "Black checks. A pawn takes the rook.",
    203: "Will White wait for the queen?",
    210: "The team waits. The queen delivers checkmate.",
}
explanations = {
    28: "The queen moves first. Black’s knight loses its chance to move.",
    46: "The queen blunders. Her teammates can’t help until White moves.",
    62: "Six turns for the queen. Both black knights are still on their starting squares.",
    78: "The bishop on e2 can take the queen. If anyone else moves, she could escape.",
    121: "The knight attacks two pieces. Black can only save one.",
    203: "The queen has mate. A teammate moving first would give Black another turn.",
}
capture = []
for start,end in zip(notes, [*list(notes)[1:],216.5]):
    if start in holds:
        capture.append([before(start),at(start),"PAUSED",explanations[start]])
    capture.append([at(start),before(end),"",notes[start]])
assert capture[-1][1] == duration
assert all(a[1] == b[0] for a,b in zip(capture,capture[1:]))
(work/"captions.json").write_text(json.dumps(capture))
render_audio()
