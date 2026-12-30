import React, { useState, useEffect } from "react";
import { Chess } from "chess.js";
import { Piece } from "./appearance";
import { Play, RotateCcw } from "lucide-react";
import "./tutorial.css";

const position = "6k1/5ppp/8/8/3b4/2Q5/P7/4R2K w - - 0 1";
export default function Tutorial({ close, videoFirst }) {
  const [stage, setStage] = useState(videoFirst ? "video" : "queen");
  const [selected, select] = useState(false);
  const [hint, setHint] = useState("");
  function go(s) {
    select(false);
    setHint("");
    setStage(s);
  }
  useEffect(() => {
    if (stage !== "pawn") return;
    const timer = setTimeout(() => setStage("capture"), 1800);
    return () => clearTimeout(timer);
  }, [stage]);
  const game = new Chess(position);
  if (["pawn", "capture", "rook", "rookWin"].includes(stage)) game.move("a4");
  if (["capture", "rook", "rookWin"].includes(stage)) game.move("Bxc3");
  if (stage === "rookWin") game.move("Re8#");
  if (stage === "queenWin") game.move("Qc8#");
  const win = game.isCheckmate(),
    rook = stage === "rook",
    take = stage === "capture";
  const from = rook ? "e1" : "c3",
    dest = rook ? "e8" : "c8";
  const interactive = rook || stage === "queen";
  const legal =
    interactive && selected
      ? game.moves({ square: from, verbose: true }).map((m) => m.to)
      : [];
  const message = {
    queen:
      "You control the white queen. Tap it and find mate in one, or wait to see who goes first.",
    pawn: "Your pawn moved first. White’s turn is over, even though you had checkmate.",
    capture: "Black took your queen. Tap the + on the white rook to take over.",
    rook: "You’re the rook now. Tap it, then move straight up the file for checkmate.",
    queenWin:
      "You moved first. The black king has nowhere to go. Try waiting to see the other ending.",
    rookWin:
      "You lost your queen, took over the rook and won the game. That’s team chess.",
  };
  return (
    <div className="lesson">
      <div className="eyebrow">
        Silent Team Chess · {stage === "video" ? "30 seconds" : "Practice"}
      </div>
      {stage === "video" ? (
        <>
          <h2>How teams share a turn</h2>
          <video
            poster="/media/poster.jpg?v=2"
            controls
            playsInline
            preload="metadata"
            src="/media/silent-team-chess-horizontal.mp4?v=3"
          >
            <track
              kind="captions"
              src="/media/narration.vtt"
              srcLang="en"
              label="English"
            />
          </video>
          <button className="primary full" onClick={() => go("queen")}>
            Practice with the queen
          </button>
        </>
      ) : (
        <>
          <h2>
            {win
              ? "Checkmate!"
              : take
                ? "You’ve been captured"
                : rook
                  ? "One more chance"
                  : stage === "pawn"
                    ? "Too late!"
                    : "Move or wait?"}
          </h2>
          <p aria-live="polite">{hint || message[stage]}</p>
          <div className="lesson-board">
            {game
              .board()
              .flat()
              .map((p, i) => {
                const sq = "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)),
                  own = interactive && sq === from,
                  target = legal.includes(sq),
                  plus = take && sq === "e1";
                return (
                  <button
                    key={sq}
                    aria-label={
                      sq +
                      (own
                        ? " your piece"
                        : plus
                          ? " take over rook"
                          : target
                            ? " legal move"
                            : "")
                    }
                    disabled={!(own || plus || target)}
                    className={[
                      (Math.floor(i / 8) + i) % 2 ? "dark" : "light",
                      own || plus ? "mine" : "",
                      selected && own ? "picked" : "",
                      target ? "target" : "",
                    ].join(" ")}
                    onClick={() => {
                      if (plus) return go("rook");
                      if (own) {
                        select(!selected);
                        setHint("");
                        return;
                      }
                      if (sq === dest) return go(rook ? "rookWin" : "queenWin");
                      setHint(
                        "That’s legal, but there’s a mate in one. Try " +
                          dest.toUpperCase() +
                          " at the top of the board.",
                      );
                    }}
                  >
                    {p && <Piece color={p.color} type={p.type} />}
                    {(plus || own) && <b>{plus ? "+" : "YOU"}</b>}
                  </button>
                );
              })}
          </div>
          <div className="lesson-actions">
            {stage === "queen" && (
              <button className="primary" onClick={() => go("pawn")}>
                Wait for a teammate
              </button>
            )}
            {stage === "queenWin" && (
              <button className="outline-button" onClick={() => go("pawn")}>
                What if I waited?
              </button>
            )}
            {stage !== "queen" && (
              <button onClick={() => go("queen")}>
                <RotateCcw size={16} /> Retry
              </button>
            )}
            <button onClick={win ? close : () => go("video")}>
              {win ? (
                "Back to lobby"
              ) : (
                <>
                  <Play size={14} /> Watch ad
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
