from pathlib import Path
import json

base = Path("/tmp/chessfilm/rules")
times = json.loads(Path("promo/scripted-timing.json").read_text())
rows = []

def add(path, frames):
    rows.extend([f"file '{path}'", "option framerate 20", f"duration {frames/20:.2f}"])

for index, end in enumerate(times):
    start = times[index-1] if index else 11
    for elapsed in range(end-start):
        frames = 20 + (start*20 if index == elapsed == 0 else 0)
        if elapsed == end-start-1:
            frames -= 8
        add(base / f"{index}-{elapsed}.png", frames)
    for step in range(1,9):
        add(base / f"{index:02}-m{step}.png", 1)

last = base / f"{len(times)}-0.png"
add(last, 4290-20*times[-1])
rows.append(f"file '{last}'")
Path("/tmp/chessfilm/spectator-list.txt").write_text("\n".join(rows)+"\n")
