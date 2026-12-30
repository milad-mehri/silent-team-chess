import React, { useEffect, useState } from "react";
import MoveAnnotation from "./MoveAnnotation";
import { Chess } from "chess.js";
import { Piece, boardThemes } from "./appearance";
import { ChevronLeft, ChevronRight, X, MessageCircle } from "lucide-react";

export function ReviewDialogue({ text }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <div className="history-dialogue">
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        <MessageCircle size={14} /> Piece commentary
      </button>
      <p hidden={!open}>{text}</p>
    </div>
  );
}

export default function GameReview({
  game,
  appearance,
  labels,
  onClose,
  positionIndex,
  title = "Game review",
}) {
  const [localIndex, setIndex] = useState(0);
  const index = positionIndex ?? localIndex;
  const [focus, setFocus] = useState(null);
  const [hover, setHover] = useState(null);
  const history = game.history;
  const chess = new Chess();
  for (const m of history.slice(0, index))
    chess.move({
      from: m.from,
      to: m.to,
      promotion: m.san.includes("=") ? m.piece : "q",
    });
  const board = chess.board().flat().filter(Boolean);
  const frame = game.analysis?.frames?.[index];
  const plans = frame?.plans || [];
  const active = plans.filter(
    (p) => p.commentary && board.some((b) => b.square === p.from),
  );
  const selected = active.find((p) => p.pieceId === (hover || focus));
  const moments = history
    .map((m, i) => ({
      m,
      i,
      weight:
        (m.san.includes("=") ? 100 : 0) +
        (m.captured ? 4 : 0) +
        (m.san.includes("+") ? 2 : 0) +
        Math.min(20, (m.evaluationLoss || 0) * 3),
    }))
    .filter((x) => x.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 12)
    .sort((a, b) => a.i - b.i);
  const go = (n) => {
    setIndex(Math.max(0, Math.min(history.length, n)));
    setFocus(null);
    setHover(null);
  };
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") {
        setFocus(null);
        setHover(null);
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(index - 1);
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(index + 1);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, history.length]);
  const last = history[index - 1];
  const next = history[index];
  const positionPieces =
    index === 0
      ? game.pieces.map((p) => ({ ...p, square: p.id }))
      : game.analysis?.frames?.[index - 1]?.pieces || [];
  const legal = chess.moves({ verbose: true });
  const humansWithMoves = positionPieces.filter(
    (p) =>
      p.owner &&
      p.color === chess.turn() &&
      legal.some((m) => m.from === p.square),
  );
  return (
    <section
      className="review-page"
      style={boardThemes[appearance.board].variables}
    >
      <div className="review-header">
        <div>
          <small>SILENT TEAM CHESS</small>
          <h1>{title}</h1>
        </div>
        <button className="outline-button" onClick={onClose}>
          <X size={16} /> Close review
        </button>
      </div>
      <div className="review-layout">
        <div className="review-board-area">
          <div className="review-board">
            {Array.from({ length: 8 }, (_, r) =>
              Array.from({ length: 8 }, (_, f) => {
                const square = "abcdefgh"[f] + (8 - r),
                  piece = board.find((p) => p.square === square);
                const plan = active.find((p) => p.from === square);
                return (
                  <div
                    className={`review-square ${(r + f) % 2 ? "dark" : "light"} ${last?.from === square ? "move-origin" : ""} ${last?.to === square ? "move-destination" : ""} ${selected?.from === square ? "focused" : ""}`}
                    key={square}
                    onPointerEnter={(event) => {
                      if (event.pointerType === "mouse")
                        setHover(plan?.pieceId || null);
                    }}
                    onPointerLeave={() => setHover(null)}
                  >
                    {piece && (
                      <button
                        className="review-piece"
                        aria-label={`${piece.color === "w" ? "White" : "Black"} ${labels[piece.type]} ${square}${plan ? " · Piece commentary" : ""}`}
                        aria-pressed={plan ? focus === plan.pieceId : undefined}
                        onClick={() => {
                          setHover(null);
                          setFocus(
                            plan && focus !== plan.pieceId
                              ? plan.pieceId
                              : null,
                          );
                        }}
                      >
                        <Piece type={piece.type} color={piece.color} />
                      </button>
                    )}
                    {f === 0 && <small className="rank">{8 - r}</small>}
                    {r === 7 && <small className="file">{"abcdefgh"[f]}</small>}
                    {last?.to === square && <MoveAnnotation move={last} />}
                    {plan && (
                      <span className="thought-dot" aria-hidden="true">
                        <MessageCircle size={12} />
                      </span>
                    )}
                  </div>
                );
              }),
            )}
          </div>
          <div className="review-dialogue" aria-live="polite">
            {selected ? (
              <>
                <strong>
                  {labels[board.find((b) => b.square === selected.from)?.type]}{" "}
                  · {selected.from.toUpperCase()}
                </strong>
                <span>{selected.commentary}</span>
                <button
                  aria-label="Close commentary"
                  onClick={() => {
                    setHover(null);
                    setFocus(null);
                  }}
                >
                  <X size={16} />
                </button>
              </>
            ) : active.length > 0 ? (
              <span>
                Hover or tap a speech marker to read a piece’s thoughts.
              </span>
            ) : null}
          </div>
          <div className="review-timeline" aria-label="Move quality timeline">
            {history.map((m, i) => (
              <button
                key={m.id}
                onClick={() => go(i)}
                title={`${Math.floor(i / 2) + 1}. ${m.san}`}
                className={`${i === index ? "current" : ""} ${m.color}`}
                style={{
                  height:
                    Math.min(100, 20 + (m.evaluationLoss || 0) * 22) + "%",
                }}
              />
            ))}
          </div>
          <small className="timeline-label">
            Move timeline · taller bars indicate greater recorded evaluation
            loss
          </small>
          <div className="review-nav">
            <button disabled={!index} onClick={() => go(0)}>
              Start
            </button>
            <button
              disabled={!index}
              onClick={() => go(index - 1)}
              aria-label="Previous move"
            >
              <ChevronLeft />
            </button>
            <strong>
              {index === history.length
                ? "Final position"
                : `Before ${Math.floor(index / 2) + 1}${index % 2 ? "..." : "."} ${next?.san}`}
            </strong>
            <button
              disabled={index === history.length}
              onClick={() => go(index + 1)}
              aria-label="Next move"
            >
              <ChevronRight />
            </button>
            <button onClick={() => go(history.length)}>End</button>
          </div>
        </div>
        <aside className="review-panel">
          <small>POSITION REVIEW</small>
          <h2>
            {next
              ? `${Math.floor(index / 2) + 1}${index % 2 ? "..." : "."} ${next.san}`
              : "Final position"}
          </h2>
          {next && (
            <p>
              {next.name} · {(next.waitMs / 1000).toFixed(1)}s team wait
            </p>
          )}
          {next?.evaluationLoss != null && (
            <p>
              Estimated evaluation loss · {next.evaluationLoss.toFixed(2)} pawns
            </p>
          )}
          {!active.length && (
            <p className="review-hint">
              No piece commentary was recorded for this position.
            </p>
          )}
          {next?.controller === "ai" && humansWithMoves.length > 0 && (
            <div className="review-context">
              <strong>Human options</strong>
              <p>
                {humansWithMoves
                  .map((p) => `${labels[p.type]} on ${p.square.toUpperCase()}`)
                  .join(", ")}{" "}
                had legal moves. The team used {(next.waitMs / 1000).toFixed(1)}
                s before the AI move.
              </p>
              <small>Board-based summary.</small>
            </div>
          )}
          <h3>Key moments</h3>
          <div className="review-moments">
            {moments.map(({ m, i }) => (
              <button
                className={index === i ? "active" : ""}
                key={m.id}
                onClick={() => go(i)}
              >
                <strong>
                  {Math.floor(i / 2) + 1}
                  {i % 2 ? "..." : "."} {m.san}
                </strong>
                <span>
                  {m.san.includes("=")
                    ? "Promotion"
                    : m.evaluationLoss >= 1.5
                      ? "Evaluation swing"
                      : m.captured
                        ? "Capture"
                        : "Check"}
                </span>
              </button>
            ))}
          </div>
          <h3>Move list</h3>
          <div className="review-moves">
            {history.map((m, i) => (
              <button
                className={index === i ? "active" : ""}
                key={m.id}
                onClick={() => go(i)}
              >
                {Math.floor(i / 2) + 1}
                {i % 2 ? "..." : "."} {m.san}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
