"""Edit existing narration from demo1 and the original match review."""
from pathlib import Path
import subprocess
import wave
from array import array

output = Path("/tmp/chessfilm/male-review")
output.mkdir(parents=True, exist_ok=True)
rate = 48000
length = 214.5
voice = array("h", [0]) * int(rate * length)
cues = []
def excerpt(source, start, end, at, caption):
    path = Path("promo/narrator.wav" if source == "demo" else f"promo/scripted-audio/{source}.wav")
    duration = end - start
    # Level the older recordings against the demo1 narrator.
    pitch = {"opening": 0.92, "raid": 0.87, "middle": 0.9}.get(source, 1)
    audio = subprocess.check_output([
        "ffmpeg", "-v", "error", "-ss", str(start), "-i", str(path), "-t", str(duration),
        "-af", f"asetrate={int(rate*pitch)},aresample={rate},atempo={1/pitch},afade=t=in:d=0.025,afade=t=out:st={duration-0.04}:d=0.04,loudnorm=I=-17:TP=-2:LRA=7",
        "-ar", str(rate), "-ac", "1", "-f", "s16le", "-"
    ])
    samples = array("h", audio)
    offset = round(at * rate)
    voice[offset:offset+len(samples)] = samples
    cues.append((at, at + duration, caption))

excerpt("demo", 0, 3.65, 0, "Imagine playing chess, but you control just one piece.")
excerpt("demo", 7.7, 11.3, 4, "You can’t talk, and you share one clock.")
excerpt("demo", 11.4, 14.95, 9, "You both want to move. Who gets the turn?")
excerpt("demo", 19, 22.2, 20, "Black plays. Now White’s up again.")
excerpt("opening", 7.4, 12.45, 26, "Black’s queen comes out early, then shifts to G six.")
excerpt("raid", 2.55, 7.26, 41, "The queen swings to G four, then grabs on G two.")
excerpt("chase", 2.4, 6.4, 52, "Rook G one attacks the queen. She slips to H three.")
excerpt("chase", 6.6, 11.1, 60, "White develops the bishop, and Black sends the queen back to H five.")
excerpt("chase", 11.2, 14.9, 66, "Notice how little of Black’s army has moved.")

excerpt("attack", 0.2, 2.72, 98, "White brings the knight back to F three.")
excerpt("attack", 7.8, 10.55, 103, "Then knight takes G five with check.")
excerpt("attack", 10.65, 14.8, 110, "The king retreats, and White’s other knight heads for D five.")
excerpt("middle", 2.2, 4.7, 144, "White supports the center with C three.")
excerpt("middle", 5.2, 9.95, 149, "The pawn recaptures on D four. Queen C two follows.")
excerpt("middle", 10, 14.8, 156, "Black checks with bishop B four, and the white king steps to D one.")
excerpt("endgame", 0.1, 5.75, 185, "Queen C four keeps the pressure on. Black checks with rook D three.")
excerpt("endgame", 6.15, 10.64, 191, "King C one, D five, and now queen C six.")
excerpt("mate", 3.45, 6.28, 207, "And the queen reaches E six. Checkmate.")
excerpt("mate", 12.1, 14.8, 211, "White’s pieces finished the job together.")
with wave.open(str(output / "voice.wav"), "wb") as wav:
    wav.setparams((1,2,rate,0,"NONE","NONE"))
    wav.writeframes(voice.tobytes())

def timestamp(seconds):
    minutes, seconds = divmod(seconds,60)
    return f"00:{int(minutes):02d}:{seconds:06.3f}"
captions = ["WEBVTT", ""]
for start,end,words in cues:
    captions.extend([f"{timestamp(start)} --> {timestamp(end)}",words,""])
Path("public/media/male-review.vtt").write_text("\n".join(captions))
