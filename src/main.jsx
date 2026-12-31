import AnalyticsChoice from "./AnalyticsChoice";
import { configureAnalytics, preference, track } from "./analytics";
import MoveAnnotation from "./MoveAnnotation";
import ProjectVideos from "./ProjectVideos";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { io } from "socket.io-client";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Eye,
  Flag,
  Handshake,
  Info,
  Link,
  RotateCcw,
  Shield,
  Users,
  User,
  X,
  Zap,
  Download,
  History,
  Radio,
  ArrowLeftRight,
  Palette,
} from "lucide-react";
import "@fontsource-variable/fraunces/index.css";
import "@fontsource-variable/dm-sans/index.css";
import "./style.css";
import "./club.css";
import "./tutorial.css";
import Lobby from "./Lobby";
import PiecePicker, { modes } from "./PiecePicker";
import GameReview, { ReviewDialogue } from "./GameReview";
import { Chess } from "chess.js";
import {
  Piece,
  AppearanceContext,
  AppearanceSettings,
  readAppearance,
  boardThemes,
} from "./appearance.jsx";
configureAnalytics(preference());
const socket = io();
const labels = {
  p: "Pawn",
  r: "Rook",
  n: "Knight",
  b: "Bishop",
  q: "Queen",
  k: "King",
};
let playerToken = localStorage.getItem("hc-player");
if (!playerToken) {
  playerToken = Array.from(
    crypto.getRandomValues(new Uint8Array(24)),
    (value) => value.toString(16).padStart(2, "0"),
  ).join("");
  localStorage.setItem("hc-player", playerToken);
}
const fmt = (ms) =>
  `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, "0")}`;
function App() {
  const [appearance, setAppearance] = useState(readAppearance);
  useEffect(() => {
    try {
      localStorage.setItem("hc-appearance", JSON.stringify(appearance));
    } catch {}
  }, [appearance]);
  const [playerId, setPlayerId] = useState(null);
  const [game, setGame] = useState(null),
    [connected, setConnected] = useState(false),
    [error, setError] = useState(""),
    [name, setName] = useState(localStorage.getItem("hc-name") || ""),
    [reviewPage, setReviewPage] = useState(false),
    [review, setReview] = useState(null),
    [selected, setSelected] = useState(null),
    [preview, setPreview] = useState(null),
    [modal, setModal] = useState(null),
    [nextMode, setNextMode] = useState(null),
    [inspectedId, setInspectedId] = useState(null),
    [copied, setCopied] = useState(false),
    [tab, setTab] = useState("activity"),
    [flipped, setFlipped] = useState(false),
    [joinCode, setJoinCode] = useState(""),
    [promotion, setPromotion] = useState(null),
    [saved, setSaved] = useState([]);
  const initialJoin = useRef(true),
    historyRef = useRef(null);
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") {
        setModal(null);
        setPromotion(null);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      const room = new URLSearchParams(location.search).get("room");
      socket.emit(
        "join",
        { room, playerId: playerToken, name: localStorage.getItem("hc-name") },
        (r) => {
          if (r.error) setError(r.error);
          else {
            setError("");
            setPlayerId(r.playerId);
            setName(r.name);
            const u = new URL(location.href);
            u.searchParams.set("room", r.room);
            history.replaceState({}, "", u);
          }
        },
      );
    };
    socket.on("connect", onConnect);
    socket.on("disconnect", () => setConnected(false));
    socket.on("state", setGame);
    if (socket.connected && initialJoin.current) {
      initialJoin.current = false;
      onConnect();
    }
    return () => {
      socket.off("connect", onConnect);
      socket.off("state", setGame);
    };
  }, []);
  useEffect(() => {
    setSelected(null);
    setPreview(null);
    setPromotion(null);
  }, [game?.version]);
  useEffect(() => {
    if (!game || game.status !== "finished") return;
    try {
      const list = JSON.parse(localStorage.getItem("hc-history") || "[]");
      const record = {
        id: `${game.id}-${game.history[0]?.id || game.turnStarted}`,
        room: game.id,
        date: new Date().toISOString(),
        result: game.result,
        history: game.history,
        pieces: game.pieces,
        duration: game.duration,
      };
      if (!list.some((x) => x.id === record.id)) {
        list.unshift(record);
        localStorage.setItem("hc-history", JSON.stringify(list.slice(0, 50)));
      }
    } catch {
      setError("Browser storage is full. Export this match to keep it.");
    }
  }, [game?.status]);
  useEffect(() => {
    if (game?.yourName) setName(game.yourName);
  }, [game?.yourName, game?.id]);
  const emit = (event, data = {}, done, failed) =>
    socket.emit(event, data, (r) => {
      if (r?.error) {
        setError(r.error);
        failed?.();
      } else done?.(r);
    });
  const owned =
    game?.pieces.filter((p) => playerId && p.owner === playerId) || [];
  const living = owned.filter((p) => p.square);
  const mine =
      living.find((p) => p.square === selected) || living[0] || owned[0],
    spectating = !mine,
    host = game?.host === playerId,
    playing = game?.status === "playing";
  const previousStatus = useRef(null);
  useEffect(() => {
    if (previousStatus.current === "lobby" && game?.status === "playing")
      track("match_start");
    if (previousStatus.current === "playing" && game?.status === "finished")
      track("match_finish");
    previousStatus.current = game?.status;
  }, [game?.status]);
  useEffect(() => {
    if (reviewPage) track("review_open");
  }, [reviewPage]);
  const openPicker = () => setModal("pieces");
  const changeMode = (mode) => {
    if (mode === game.controlMode) return openPicker();
    if (game.pieces.some((p) => p.owner)) {
      setNextMode(mode);
      setModal("change-mode");
      return;
    }
    emit("controlMode", { mode }, openPicker);
  };
  const claim = (p, displayName = name, mode = game.controlMode, ids) => {
    if (p && !playing && mode === "group" && !ids)
      ids = owned.map((seat) => seat.id);
    const nextName = displayName.trim() || game.yourName;
    emit(
      "claim",
      { pieceId: p?.id || null, name: nextName, mode, pieceIds: ids },
      (r) => {
        if (!playing) {
          setName(r.name);
          if (nextName !== game.yourName)
            localStorage.setItem("hc-name", nextName);
          if (p && p.color !== mine?.color) setFlipped(p.color === "b");
        }
        setModal(null);
        setTab(p ? "activity" : "analysis");
      },
    );
  };
  const rename = (value) => {
    emit("rename", { name: value }, (r) => {
      setName(r.name);
      localStorage.setItem("hc-name", value);
    });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setModal("invite");
    }
  };
  const cellClick = (sq) => {
    if (!playing || !mine?.square || game.resigned.includes(playerId)) return;
    const p = game.pieces.find((p) => p.square === sq);
    if (p?.owner === playerId) {
      if (game.turn !== mine.color) return;
      setSelected(sq);
      setPreview(null);
      emit("intent", { from: sq });
      return;
    }
    if (selected && game.turn === mine.color) {
      const possible = game.legal.filter(
        (m) => m.from === selected && m.to === sq,
      );
      if (possible.length) {
        if (possible.some((m) => m.promotion)) {
          setPreview(sq);
          setPromotion(true);
        } else sendMove(undefined, sq);
      }
    }
  };
  const sendMove = (promo, target = preview) =>
    emit(
      "move",
      {
        from: selected,
        to: target,
        promotion: promo || "q",
        version: game.version,
      },
      () => {
        setSelected(null);
        setPreview(null);
        setPromotion(null);
      },
    );
  const download = (data) => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `silent-team-chess-${data.room || data.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const openHistory = () => {
    try {
      setSaved(JSON.parse(localStorage.getItem("hc-history") || "[]"));
    } catch {
      setSaved([]);
    }
    setModal("history");
  };
  const newRoom = () => {
    socket.emit(
      "join",
      { playerId: playerToken, name: localStorage.getItem("hc-name") },
      (r) => {
        if (r.error) setError(r.error);
        else {
          setError("");
          setPlayerId(r.playerId);
          setName(r.name);
          history.replaceState({}, "", `?room=${r.room}`);
          setModal(null);
        }
      },
    );
  };
  useEffect(() => {
    if (game?.status === "finished") setTab("stats");
  }, [game?.status]);
  useEffect(() => {
    setReview(null);
  }, [game?.id, playerId]);
  useEffect(() => {
    if (review !== null) setTab("analysis");
  }, [review]);
  useEffect(() => {
    if (playing)
      setModal((prev) =>
        ["videos", "pieces", "change-mode"].includes(prev) ? null : prev,
      );
  }, [playing]);
  const lostPiece =
    playing && !!mine && !mine.square && !game.resigned.includes(playerId);
  const statusRef = useRef(null);
  useEffect(() => {
    if (!window.matchMedia("(max-width: 820px)").matches || !playing) return;
    if (lostPiece) statusRef.current?.scrollIntoView({ block: "nearest" });
    else window.scrollTo(0, 0);
  }, [playing, lostPiece]);
  if (!game)
    return (
      <div className="loading">
        <div className="brand">
          <span className="brand-symbol">
            s<span>c</span>
          </span>
          Silent Team Chess<span className="brand-dot">.</span>
        </div>
        <p>{error || "Joining the room…"}</p>
        {error && (
          <button className="primary" onClick={newRoom}>
            Create a new room <ArrowRight size={16} />
          </button>
        )}
      </div>
    );
  const canReview = spectating || game.status === "finished";
  const reviewing =
    canReview && review !== null && review < game.history.length;
  const frames = game.analysis?.frames || [];
  const reviewIndex = reviewing ? review : game.history.length;
  const replayPieces = () => {
    const chess = new Chess();
    const pieces = chess
      .board()
      .flat()
      .filter(Boolean)
      .map((p) => {
        const current = game.pieces.find((x) => x.id === p.square);
        return {
          ...p,
          id: p.square,
          owner: current?.owner,
          name: current?.name,
        };
      });
    for (const m of game.history.slice(0, reviewIndex)) {
      const played = chess.move({
        from: m.from,
        to: m.to,
        promotion: m.piece !== "p" && m.san.includes("=") ? m.piece : "q",
      });
      if (played.captured) {
        const square = played.flags.includes("e") ? m.to[0] + m.from[1] : m.to;
        const victim = pieces.find((p) => p.square === square);
        if (victim) victim.square = null;
      }
      const piece = pieces.find((p) => p.square === m.from);
      if (piece) {
        piece.square = m.to;
        piece.type = played.promotion || piece.type;
      }
      if (played.flags.includes("k") || played.flags.includes("q")) {
        const kingSide = played.flags.includes("k");
        const rook = pieces.find(
          (p) => p.square === (kingSide ? "h" : "a") + m.from[1],
        );
        if (rook) rook.square = (kingSide ? "f" : "d") + m.from[1];
      }
    }
    return pieces;
  };
  const boardPieces = reviewing
    ? frames[reviewIndex - 1]?.pieces || replayPieces()
    : game.pieces;
  const inspected = boardPieces.find((p) => p.id === inspectedId);
  const ownerLabel = (p) => {
    if (p.owner && !game.resigned.includes(p.owner)) {
      return p.owner === playerId ? "You · " + p.name : p.name;
    }
    return game.status === "lobby" ? "Available" : "AI";
  };
  const inspect = (p) => {
    setInspectedId(p.id);
    setModal("piece-info");
  };
  const viewAnalysis = reviewing
    ? frames[reviewIndex] || { plans: [], intents: {} }
    : game.analysis;
  const humanWaitContext = () => {
    if (!reviewing || !game.history[reviewIndex]) return [];
    const chess = new Chess();
    for (const m of game.history.slice(0, reviewIndex))
      chess.move({
        from: m.from,
        to: m.to,
        promotion: m.san.includes("=") ? m.piece : "q",
      });
    const played = game.history[reviewIndex];
    if (played.controller !== "ai") return [];
    const legal = chess.moves({ verbose: true });
    return boardPieces.filter(
      (p) =>
        p.owner &&
        p.color === chess.turn() &&
        p.square &&
        legal.some((m) => m.from === p.square),
    );
  };
  const keyMoments = game.history
    .map((m, index) => {
      const promotion = m.san.includes("=");
      const loss = m.evaluationLoss ?? 0;
      const check = m.san.includes("+") || m.san.includes("#");
      const weight =
        (promotion ? 100 : 0) +
        Math.min(20, loss * 3) +
        (m.captured ? 4 : 0) +
        (check ? 2 : 0);
      const reason = promotion
        ? "Pawn promotion"
        : loss >= 1.5
          ? "Large evaluation change"
          : m.captured
            ? "Capture"
            : check
              ? "Check"
              : "";
      return { m, index, weight, reason };
    })
    .filter((x) => x.reason)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 12)
    .sort((a, b) => a.index - b.index);
  const resigned = game.resigned.includes(playerId);
  const captured = lostPiece;
  const available = captured
    ? game.pieces.filter((p) => p.square && !p.owner && p.color === mine.color)
    : [];
  const legalFrom = (square) => game.legal.some((m) => m.from === square);
  const teamTurn = mine?.color === game.turn;
  const teamName = mine?.color === "w" ? "White" : "Black";
  const claimedCount = game.pieces.filter((p) => p.owner).length,
    humans = new Set(game.pieces.map((p) => p.owner).filter(Boolean)).size,
    last = game.history[reviewIndex - 1],
    files = flipped ? "hgfedcba" : "abcdefgh",
    ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const teamCount = (c) =>
    new Set(
      game.pieces.filter((p) => p.color === c && p.owner).map((p) => p.owner),
    ).size;
  const botCount = (c) =>
    game.pieces.filter(
      (p) =>
        p.color === c &&
        p.square &&
        (!p.owner || game.resigned.includes(p.owner)),
    ).length;
  const stats = (c) => {
    const moves = game.history.filter((m) => m.color === c);
    return {
      moves: moves.length,
      avg: moves.length
        ? (
            moves.reduce((a, m) => a + m.waitMs, 0) /
            moves.length /
            1000
          ).toFixed(1)
        : "—",
      captures: moves.filter((m) => m.captured).length,
      loss: (() => {
        const rated = moves.filter((m) => m.evaluationLoss != null);
        return rated.length
          ? (
              rated.reduce((a, m) => a + m.evaluationLoss, 0) / rated.length
            ).toFixed(2)
          : "—";
      })(),
    };
  };
  const contributors = new Map(
    game.pieces
      .filter((p) => p.owner)
      .map((p) => [
        p.owner,
        { id: p.owner, name: p.name, type: p.type, color: p.color },
      ]),
  );
  for (const p of game.pieces) {
    if (!p.owner && p.square) {
      const id = `ai-${p.id}`;
      contributors.set(id, {
        id,
        name: `AI ${p.color === "w" ? "White" : "Black"} ${labels[p.type]} · ${p.id.toUpperCase()}`,
        type: p.type,
        color: p.color,
      });
    }
  }
  for (const m of game.history) {
    const id = m.actorId || `ai-${m.pieceId}`;
    if (!contributors.has(id))
      contributors.set(id, { id, name: m.name, type: m.piece, color: m.color });
  }
  return (
    <AppearanceContext.Provider value={appearance.pieces}>
      <>
        <header className="header">
          <div className="wordmark">
            <svg viewBox="0 0 42 42" aria-hidden="true">
              <path
                fill="currentColor"
                d="M0 0h14v14H0zm28 0h14v14H28zM14 14h14v14H14zM0 28h14v14H0zm28 0h14v14H28z"
              />
            </svg>
            Silent Team Chess
          </div>
          <nav>
            <button onClick={() => setModal("rules")}>How to play</button>
            <button onClick={() => setModal("videos")}>Videos</button>
            <button onClick={openHistory}>History</button>
            <button onClick={() => setModal("appearance")}>
              <Palette size={17} />
              Customize
            </button>
          </nav>
          <button className="room-button" onClick={() => setModal("room")}>
            <span className="room-label">Room</span> {game.id}
            <ChevronDown size={15} />
          </button>
          <button className="invite-button" onClick={copy}>
            {copied ? <Check size={16} /> : <Link size={16} />}
            {copied ? "Copied" : "Invite"}
          </button>
        </header>
        <main className={game.status}>
          {reviewPage && game.status === "finished" ? (
            <GameReview
              game={game}
              appearance={appearance}
              labels={labels}
              onClose={() => setReviewPage(false)}
            />
          ) : (
            <>
              {game.status === "finished" && (
                <button
                  className="open-review primary"
                  onClick={() => setReviewPage(true)}
                >
                  Open game review <ArrowRight size={18} />
                </button>
              )}
              <div className="game-layout">
                <section
                  className="board-column"
                  style={boardThemes[appearance.board].variables}
                >
                  {playing && mine && !resigned && (
                    <div
                      ref={statusRef}
                      className={`player-strip ${captured ? "lost" : ""}`}
                      role="status"
                    >
                      <Piece type={mine.type} color={mine.color} />
                      <div>
                        <b>
                          {captured
                            ? owned.length > 1
                              ? "All your pieces were captured"
                              : `Your ${labels[mine.type].toLowerCase()} was captured`
                            : living.length > 1 && !selected
                              ? `${teamName} · ${living.length} pieces`
                              : `${teamName} ${labels[mine.type]} on ${mine.square.toUpperCase()}`}
                        </b>
                        <span>
                          {captured
                            ? available.length
                              ? "Tap + on a piece or choose from the list."
                              : "No AI teammates left to take over. You can still follow the game."
                            : !teamTurn
                              ? "Opponent’s turn."
                              : selected &&
                                  !legalFrom(selected) &&
                                  living.some((p) => legalFrom(p.square))
                                ? "This piece is blocked. Pick another."
                                : !living.some((p) => legalFrom(p.square))
                                  ? "A teammate needs to move."
                                  : selected
                                    ? "Tap a highlighted square to move."
                                    : living.length > 1
                                      ? "Tap any of your highlighted pieces."
                                      : "Your team’s turn. Tap your piece."}
                        </span>
                      </div>
                      {captured && available.length > 0 && (
                        <button onClick={() => setModal("switch")}>
                          Choose piece
                        </button>
                      )}
                    </div>
                  )}
                  <div className="team-bar">
                    <div className="team-identity">
                      <span
                        className={`team-mark ${flipped ? "white" : "black"}`}
                      />
                      <strong>{flipped ? "White" : "Black"} team</strong>
                      <span className="team-caption">
                        {teamCount(flipped ? "w" : "b")}{" "}
                        {teamCount(flipped ? "w" : "b") === 1
                          ? "human"
                          : "humans"}{" "}
                        · {botCount(flipped ? "w" : "b")} AI
                      </span>
                    </div>
                    <button
                      className="flip"
                      title="Flip board"
                      onClick={() => setFlipped(!flipped)}
                    >
                      <ArrowLeftRight size={16} /> Flip board
                    </button>
                  </div>
                  {canReview && game.history.length > 0 && (
                    <div className="review-controls">
                      <button
                        onClick={() => setReview(0)}
                        disabled={reviewIndex === 0}
                      >
                        Start
                      </button>
                      <button
                        onClick={() => setReview(Math.max(0, reviewIndex - 1))}
                        disabled={reviewIndex === 0}
                        aria-label="Previous move"
                      >
                        ←
                      </button>
                      <span>
                        {reviewing ? `After ${reviewIndex} moves` : "Live"} ·{" "}
                        {reviewIndex}/{game.history.length}
                      </span>
                      <button
                        onClick={() =>
                          setReview(
                            reviewIndex + 1 >= game.history.length
                              ? null
                              : reviewIndex + 1,
                          )
                        }
                        disabled={!reviewing}
                        aria-label="Next move"
                      >
                        →
                      </button>
                      <button
                        onClick={() => setReview(null)}
                        disabled={!reviewing}
                      >
                        Live
                      </button>
                    </div>
                  )}
                  <div className="board-wrap">
                    <div className="rank-labels">
                      {ranks.map((r) => (
                        <span key={r}>{r}</span>
                      ))}
                    </div>
                    <div className="board" role="grid" aria-label="Chess board">
                      {ranks.flatMap((rank, ri) =>
                        [...files].map((file, fi) => {
                          const sq = file + rank,
                            p = boardPieces.find((p) => p.square === sq),
                            legal =
                              selected &&
                              game.legal.some(
                                (m) => m.from === selected && m.to === sq,
                              ),
                            own = !!playerId && p?.owner === playerId,
                            canTake = available.includes(p);
                          return (
                            <button
                              role="gridcell"
                              aria-label={`${sq}${p ? ` ${p.color === "w" ? "white" : "black"} ${labels[p.type]}${own ? " your piece" : canTake ? " take over" : p.owner ? " · " + ownerLabel(p) : ""}` : ""}`}
                              key={sq}
                              className={`square ${(ri + fi) % 2 ? "dark" : "light"} ${selected === sq ? "selected" : ""} ${preview === sq ? "preview" : ""} ${last && (last.from === sq || last.to === sq) ? "last-move" : ""} ${own ? "your-piece" : ""} ${canTake ? "takeable" : ""}`}
                              disabled={game.status === "lobby" && !p}
                              title={
                                canTake
                                  ? `Take over ${labels[p.type]} on ${sq.toUpperCase()}`
                                  : p
                                    ? ownerLabel(p)
                                    : undefined
                              }
                              onClick={() => {
                                if (game.status === "lobby") {
                                  if (
                                    own ||
                                    (game.controlMode !== "single" && !p.owner)
                                  )
                                    openPicker();
                                  else if (p.owner) inspect(p);
                                  else claim(p);
                                } else if (canTake) {
                                  claim(p);
                                } else if (
                                  p &&
                                  !legal &&
                                  (!own || !playing || resigned)
                                ) {
                                  inspect(p);
                                } else {
                                  cellClick(sq);
                                }
                              }}
                            >
                              {p && <Piece type={p.type} color={p.color} />}{" "}
                              {last?.to === sq && (reviewing || spectating) && (
                                <MoveAnnotation move={last} />
                              )}
                              {own && !resigned && (
                                <span className="board-you">YOU</span>
                              )}
                              {canTake && (
                                <span className="take-marker">+</span>
                              )}
                              {own && <span className="own-dot" />}
                              {p?.owner &&
                                !own &&
                                !game.resigned.includes(p.owner) && (
                                  <span className="human-dot">
                                    <User size={12} aria-hidden="true" />
                                  </span>
                                )}
                              {legal && (
                                <span
                                  className={`legal-dot ${p ? "capture" : ""}`}
                                />
                              )}{" "}
                              {preview === sq && (
                                <span className="preview-ring" />
                              )}
                            </button>
                          );
                        }),
                      )}
                    </div>
                    <div className="file-labels">
                      {[...files].map((f) => (
                        <span key={f}>{f}</span>
                      ))}
                    </div>
                  </div>
                  <div className="team-bar bottom-team">
                    <div className="team-identity">
                      <span
                        className={`team-mark ${flipped ? "black" : "white"}`}
                      />
                      <strong>{flipped ? "Black" : "White"} team</strong>
                      <span className="team-caption">
                        {teamCount(flipped ? "b" : "w")}{" "}
                        {teamCount(flipped ? "b" : "w") === 1
                          ? "human"
                          : "humans"}{" "}
                        · {botCount(flipped ? "b" : "w")} AI
                      </span>
                    </div>
                    <span className="online">
                      <i className="online-dot" />
                      {connected ? game.players + " online" : "Reconnecting…"}
                    </span>
                  </div>
                </section>
                <aside className="sidebar">
                  {game.status === "lobby" ? (
                    <Lobby
                      watching={tab === "analysis" && !mine}
                      onPlay={() => setTab("activity")}
                      {...{
                        game,
                        host,
                        connected,
                        mine,
                        owned,
                        openPicker,
                        changeMode,
                        claim,
                        name,
                        rename,
                        labels,
                        emit,
                        claimedCount,
                      }}
                    />
                  ) : (
                    <>
                      <section className="clock-card">
                        <div className="clocks">
                          {["w", "b"].map((c) => (
                            <div
                              key={c}
                              className={`clock ${playing && game.turn === c ? "ticking" : ""} ${game.clocks[c] < 30000 ? "low" : ""}`}
                            >
                              <div>
                                <span
                                  className={`team-mark ${c === "w" ? "white" : "black"}`}
                                />
                                {c === "w" ? "White" : "Black"}
                                {playing && game.turn === c && (
                                  <span className="clock-pulse" />
                                )}
                              </div>
                              <strong>{fmt(game.clocks[c])}</strong>
                            </div>
                          ))}
                        </div>
                        <div className="clock-caption">
                          {game.result ? (
                            <>
                              <Flag size={12} />
                              {game.result.winner
                                ? `${game.result.winner === "w" ? "White" : "Black"} wins`
                                : "Draw"}{" "}
                              · {game.result.reason}
                            </>
                          ) : (
                            <>
                              <span className="online-dot" />
                              {game.turn === "w" ? "White" : "Black"} to move
                              {game.check ? " · Check!" : ""}
                            </>
                          )}
                        </div>
                      </section>
                      {playing && (resigned || !mine) && (
                        <div className="seat-card">
                          {resigned
                            ? "You resigned. AI controls your pieces."
                            : "Spectating"}
                        </div>
                      )}
                      {!playing && (
                        <button
                          className="outline-button full"
                          onClick={() => download(game)}
                        >
                          <Download size={14} />
                          Export match
                        </button>
                      )}
                      {game.ai?.error && (
                        <p className="ai-runtime ai-warning" role="status">
                          {game.ai.error}
                        </p>
                      )}
                      <section className="activity-card">
                        <div className="tabs">
                          <button
                            className={tab === "activity" ? "active" : ""}
                            onClick={() => setTab("activity")}
                          >
                            Moves <span>{game.history.length}</span>
                          </button>
                          <button
                            className={tab === "stats" ? "active" : ""}
                            onClick={() => setTab("stats")}
                          >
                            Stats
                          </button>
                          {canReview && (
                            <button
                              className={tab === "analysis" ? "active" : ""}
                              onClick={() => setTab("analysis")}
                            >
                              Analysis
                            </button>
                          )}
                        </div>
                        <div className="activity-body">
                          {tab === "activity" ? (
                            game.history.length ? (
                              <>
                                <div className="move-head">
                                  <span>#</span>
                                  <span>WHITE</span>
                                  <span>BLACK</span>
                                </div>
                                <div className="move-list" ref={historyRef}>
                                  {Array.from(
                                    {
                                      length: Math.ceil(
                                        game.history.length / 2,
                                      ),
                                    },
                                    (_, i) => (
                                      <div className="move-row" key={i}>
                                        <span>{i + 1}</span>
                                        {[
                                          game.history[i * 2],
                                          game.history[i * 2 + 1],
                                        ].map((m, j) => (
                                          <span
                                            key={j}
                                            title={
                                              m
                                                ? `${m.name} · ${(m.waitMs / 1000).toFixed(1)}s`
                                                : ""
                                            }
                                          >
                                            {m?.san || "—"}
                                            {m && (
                                              <small>
                                                {(m.waitMs / 1000).toFixed(1)}s
                                              </small>
                                            )}
                                          </span>
                                        ))}
                                      </div>
                                    ),
                                  )}
                                </div>
                              </>
                            ) : (
                              <div className="empty-state">
                                <Radio size={22} />
                                <p>The board is quiet. For now.</p>
                                <small>The first move will appear here.</small>
                              </div>
                            )
                          ) : tab === "stats" ? (
                            <>
                              <div className="stat-head">
                                <span>TEAM PERFORMANCE</span>
                                <span>W / B</span>
                              </div>
                              {[
                                ["Moves", "moves"],
                                ["Average turn", "avg"],
                                ["Captures", "captures"],
                                ["Average evaluation loss", "loss"],
                              ].map(([label, key]) => (
                                <div className="stat-row" key={key}>
                                  <span>{label}</span>
                                  <strong>
                                    {stats("w")[key]}
                                    {key === "avg" ? "s" : ""} /{" "}
                                    {stats("b")[key]}
                                    {key === "avg" ? "s" : ""}
                                  </strong>
                                </div>
                              ))}
                              {game.status === "finished" && (
                                <div className="postgame-summary">
                                  <h2>Match report</h2>
                                  {["w", "b"].map((color) => {
                                    const moves = game.history.filter(
                                      (m) => m.color === color,
                                    );
                                    const ranked = [
                                      ...new Set(
                                        moves.map(
                                          (m) => m.actorId || `ai-${m.pieceId}`,
                                        ),
                                      ),
                                    ]
                                      .map((id) => {
                                        const own = moves.filter(
                                          (m) =>
                                            (m.actorId || `ai-${m.pieceId}`) ===
                                            id,
                                        );
                                        const last = own.at(-1);
                                        return {
                                          id,
                                          label:
                                            last.controller === "human"
                                              ? last.name
                                              : `${labels[last.piece]} (AI)`,
                                          count: own.length,
                                          captures: own.filter(
                                            (m) => m.captured,
                                          ).length,
                                        };
                                      })
                                      .sort(
                                        (a, b) =>
                                          b.captures - a.captures ||
                                          b.count - a.count,
                                      )
                                      .slice(0, 2);
                                    return (
                                      <p key={color}>
                                        <strong>
                                          {color === "w" ? "White" : "Black"}{" "}
                                          standouts
                                        </strong>{" "}
                                        ·{" "}
                                        {ranked.length
                                          ? ranked
                                              .map(
                                                (p) =>
                                                  `${p.label} — ${p.count} moves, ${p.captures} captures`,
                                              )
                                              .join(" · ")
                                          : "No moves played"}
                                      </p>
                                    );
                                  })}
                                  <p>
                                    {game.result?.winner
                                      ? `${game.result.winner === "w" ? "White" : "Black"} wins`
                                      : "Draw"}{" "}
                                    · {game.result?.reason}
                                  </p>
                                  {(() => {
                                    const aiMoves = game.history.filter(
                                      (m) => m.controller === "ai",
                                    );
                                    const fastest = aiMoves.length
                                      ? Math.min(
                                          ...aiMoves.map((m) => m.waitMs),
                                        ) / 1000
                                      : null;
                                    const avg = aiMoves.length
                                      ? aiMoves.reduce(
                                          (sum, m) => sum + m.waitMs,
                                          0,
                                        ) /
                                        aiMoves.length /
                                        1000
                                      : null;
                                    return (
                                      <p>
                                        {aiMoves.length
                                          ? `AI timing · ${aiMoves.length} moves, ${avg.toFixed(1)}s average team wait, ${fastest.toFixed(1)}s fastest. Times measure the shared turn from its start.`
                                          : "No AI moves were played."}
                                      </p>
                                    );
                                  })()}
                                </div>
                              )}
                              {game.status === "finished" &&
                                keyMoments.length > 0 && (
                                  <div className="key-moments">
                                    <h3>Key moments</h3>
                                    <p>
                                      Select a moment to inspect the position
                                      before the move.
                                    </p>
                                    {keyMoments.map(({ m, index, reason }) => (
                                      <button
                                        key={m.id}
                                        onClick={() => {
                                          setReview(index);
                                          setTab("analysis");
                                        }}
                                      >
                                        <strong>
                                          {Math.floor(index / 2) + 1}
                                          {m.color === "w" ? "." : "..."}{" "}
                                          {m.san}
                                        </strong>
                                        <span>{reason}</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              <div className="stat-head">
                                INDIVIDUAL CONTRIBUTIONS
                              </div>
                              {[...contributors.values()].map((p) => {
                                const ms = game.history.filter(
                                  (m) =>
                                    (m.actorId || `ai-${m.pieceId}`) === p.id,
                                );
                                return (
                                  <div className="player-stat" key={p.id}>
                                    <Piece
                                      type={p.type}
                                      color={p.color}
                                      small
                                    />
                                    <div>
                                      {p.name || `AI ${labels[p.type]}`}
                                      <small>
                                        {ms.length} moves ·{" "}
                                        {ms.filter((m) => m.captured).length}{" "}
                                        captures ·{" "}
                                        {ms.length
                                          ? (
                                              ms.reduce(
                                                (a, m) => a + m.waitMs,
                                                0,
                                              ) /
                                              ms.length /
                                              1000
                                            ).toFixed(1)
                                          : "—"}
                                        {" s avg team wait"}
                                        {(() => {
                                          const rated = ms.filter(
                                            (m) => m.evaluationLoss != null,
                                          );
                                          return rated.length
                                            ? ` · ${(rated.reduce((a, m) => a + m.evaluationLoss, 0) / rated.length).toFixed(2)} avg loss`
                                            : "";
                                        })()}
                                      </small>
                                    </div>
                                  </div>
                                );
                              })}
                              <p className="analysis-note">
                                Turn time is the team’s wait before a move.
                                Average loss estimates lost pawn value against
                                Stockfish’s preferred play; lower is better.
                                Unanalyzed moves are excluded.
                              </p>
                            </>
                          ) : (
                            <>
                              {!reviewing && (
                                <>
                                  <div className="stat-head">
                                    MOVE SUGGESTIONS <Zap size={12} />
                                  </div>
                                  {game.analysis?.suggestions.map((m, i) => (
                                    <div className="suggestion" key={m.san}>
                                      <span>0{i + 1}</span>
                                      <strong>{m.san}</strong>
                                      <small>
                                        {m.score != null
                                          ? `${m.score > 0 ? "+" : ""}${m.score.toFixed(2)}`
                                          : m.mate != null
                                            ? `Mate ${m.mate}`
                                            : `${m.from} → ${m.to}`}
                                        {m.depth ? ` · d${m.depth}` : ""}
                                      </small>
                                    </div>
                                  ))}
                                  <p className="analysis-note">
                                    {game.analysis?.engine
                                      ? "Stockfish analysis · 500 ms per position. Evaluations are from the side to move; suggestions are estimates, not guaranteed optimal moves."
                                      : "Engine analysis pending or unavailable. Showing basic suggestions."}
                                  </p>
                                </>
                              )}
                              {reviewing && game.history[reviewIndex] && (
                                <div className="moment-detail">
                                  <strong>
                                    Played next ·{" "}
                                    {game.history[reviewIndex].san}
                                  </strong>
                                  <p>
                                    {game.history[reviewIndex].name} ·{" "}
                                    {(
                                      game.history[reviewIndex].waitMs / 1000
                                    ).toFixed(1)}
                                    s team wait
                                  </p>
                                  {humanWaitContext().length > 0 && (
                                    <div className="wait-context">
                                      <strong>Human move availability</strong>
                                      <p>
                                        {humanWaitContext()
                                          .map(
                                            (p) =>
                                              `${labels[p.type]} (human, ${p.square.toUpperCase()})`,
                                          )
                                          .join(", ")}{" "}
                                        had legal moves during this turn. The
                                        team spent{" "}
                                        {(
                                          game.history[reviewIndex].waitMs /
                                          1000
                                        ).toFixed(1)}
                                        s before the AI moved.
                                      </p>
                                      <small>
                                        Board-based summary. Individual waiting
                                        time may differ.
                                      </small>
                                    </div>
                                  )}
                                  {game.history[reviewIndex].evaluationLoss !=
                                    null && (
                                    <p>
                                      Estimated evaluation loss ·{" "}
                                      {game.history[
                                        reviewIndex
                                      ].evaluationLoss.toFixed(2)}{" "}
                                      pawns
                                    </p>
                                  )}
                                </div>
                              )}
                              <div className="stat-head">
                                {reviewing
                                  ? `PIECE STATUS BEFORE MOVE ${reviewIndex + 1}`
                                  : "AT THE BOARD"}
                              </div>
                              {reviewing && !frames[reviewIndex] && (
                                <p className="analysis-note">
                                  No commentary was recorded for this position.
                                  New matches record spectator snapshots.
                                </p>
                              )}
                              {viewAnalysis?.plans
                                .slice()
                                .sort(
                                  (a, b) =>
                                    (a.status === "blocked") -
                                      (b.status === "blocked") ||
                                    a.pieceId.localeCompare(b.pieceId),
                                )
                                .map((p) => {
                                  const piece = boardPieces.find(
                                    (x) => x.id === p.pieceId,
                                  );
                                  return (
                                    <div className="agent-plan" key={p.pieceId}>
                                      <Piece
                                        type={piece?.type}
                                        color={piece?.color}
                                        small
                                      />
                                      <div>
                                        <div className="agent-plan-heading">
                                          <strong>
                                            {piece?.color === "w"
                                              ? "White"
                                              : "Black"}{" "}
                                            {labels[piece?.type]}{" "}
                                            <small>
                                              {p.from?.toUpperCase()}
                                            </small>
                                          </strong>
                                          <span
                                            className={`agent-state state-${p.status}`}
                                          >
                                            {p.status || "waiting"}
                                          </span>
                                        </div>
                                        {reviewing ? (
                                          <ReviewDialogue
                                            key={reviewIndex}
                                            text={p.commentary || p.reason}
                                          />
                                        ) : (
                                          <p>
                                            {p.commentary ||
                                              p.reason ||
                                              "Watching the board."}
                                          </p>
                                        )}
                                        <small>
                                          {p.san
                                            ? `Considering ${p.san}`
                                            : p.status === "blocked"
                                              ? "No legal move yet"
                                              : "Own decision"}
                                          {p.nextCheckAt
                                            ? ` · ${p.model === "Stockfish" ? "acts" : "checks again"} in ${Math.max(0, Math.ceil((p.nextCheckAt - game.serverNow) / 1000))}s`
                                            : ""}
                                        </small>
                                      </div>
                                    </div>
                                  );
                                })}
                              {Object.values(viewAnalysis?.intents || {}).map(
                                (p, i) => (
                                  <div className="plan" key={i}>
                                    <span className="human-tag">H</span>
                                    <span>
                                      {p.name}:{" "}
                                      {p.to
                                        ? `${p.from} → ${p.to}`
                                        : "selecting a move"}
                                    </span>
                                  </div>
                                ),
                              )}
                              <p className="analysis-note">
                                AI decisions and human selections are visible
                                only to spectators. Human thoughts are not
                                available unless players share them. AI status
                                lines are in-character game dialogue, not
                                private model reasoning.
                              </p>
                            </>
                          )}
                        </div>
                      </section>
                      {playing &&
                        (game.resigned.length > 0 ||
                          game.drawVotes.length > 0) && (
                          <div className="vote-status">
                            {game.drawVotes.length > 0 && (
                              <span>
                                <Handshake size={12} />
                                {game.drawVotes.length} / {humans} humans agreed
                                to a draw
                              </span>
                            )}
                            {["w", "b"].map((c) => {
                              const count = new Set(
                                game.pieces
                                  .filter(
                                    (p) =>
                                      p.color === c &&
                                      game.resigned.includes(p.owner),
                                  )
                                  .map((p) => p.owner),
                              ).size;
                              return (
                                count > 0 && (
                                  <span key={c}>
                                    <Flag size={12} />
                                    {c === "w" ? "White" : "Black"}: {count} /{" "}
                                    {teamCount(c)} resigned
                                  </span>
                                )
                              );
                            })}
                          </div>
                        )}
                      {playing && mine && (
                        <div className="game-actions">
                          <button
                            disabled={game.resigned.includes(playerId)}
                            onClick={() => setModal("resign")}
                          >
                            <Flag size={13} />
                            {game.resigned.includes(playerId)
                              ? "Resigned"
                              : "Resign"}
                          </button>
                          <button
                            disabled={game.drawVotes.includes(playerId)}
                            onClick={() => setModal("draw")}
                          >
                            <Handshake size={14} />
                            {game.drawVotes.includes(playerId)
                              ? "Draw agreed"
                              : "Offer draw"}
                          </button>
                        </div>
                      )}
                      {game.ai?.mode === "openai" && host && (
                        <details className="usage-details">
                          <summary>AI usage</summary>
                          <p>
                            {game.ai.model} · {game.ai.requests} of{" "}
                            {game.ai.requestLimit} calls ·{" "}
                            {game.ai.tokens.toLocaleString()} tokens
                          </p>
                        </details>
                      )}
                      {game.status === "finished" && host && (
                        <button
                          className="primary full"
                          onClick={() => emit("reset")}
                        >
                          <RotateCcw size={15} />
                          Play again
                        </button>
                      )}
                    </>
                  )}
                </aside>
              </div>
            </>
          )}
        </main>
        <AnalyticsChoice />
        {error && (
          <div className="toast" role="alert">
            <Info size={16} />
            {error}
            <button aria-label="Dismiss" onClick={() => setError("")}>
              <X size={15} />
            </button>
          </div>
        )}
        {(modal || promotion) && (
          <div
            className="modal-backdrop"
            onMouseDown={() => {
              setModal(null);
              setPromotion(null);
            }}
          >
            <section
              className={`modal ${modal === "videos" ? "video-modal" : modal === "pieces" ? "pieces-modal" : modal === "switch" ? "switch-modal" : ""}`}
              role="dialog"
              aria-modal="true"
              aria-label={modal || "Choose promotion"}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button
                className="close-modal icon-button"
                autoFocus={modal === "videos"}
                aria-label="Close dialog"
                onClick={() => {
                  setModal(null);
                  setPromotion(null);
                }}
              >
                <X size={20} />
              </button>
              {modal === "videos" ? (
                <ProjectVideos />
              ) : modal === "piece-info" && inspected ? (
                <>
                  <div className="eyebrow">
                    {inspected.color === "w" ? "White" : "Black"} team
                  </div>
                  <h2>
                    {labels[inspected.type]} ·{" "}
                    {inspected.square?.toUpperCase() || "Captured"}
                  </h2>
                  <div className="owner-info">
                    <Piece type={inspected.type} color={inspected.color} />
                    <div>
                      <small>
                        {inspected.owner ? "Controlled by" : "Seat status"}
                      </small>
                      <strong>{ownerLabel(inspected)}</strong>
                    </div>
                  </div>
                </>
              ) : modal === "switch" ? (
                <>
                  <div className="eyebrow">{teamName} team</div>
                  <h2>Choose your next piece</h2>
                  <p>
                    {!captured
                      ? "The position has changed."
                      : !available.length
                        ? "No AI pieces available."
                        : "Tap a piece to take control immediately. The match continues while you choose."}
                  </p>
                  <div className="take-options">
                    {available.map((p) => (
                      <button
                        key={p.id}
                        className="outline-button"
                        onClick={() => claim(p)}
                      >
                        <Piece type={p.type} color={p.color} small />
                        <span>
                          {labels[p.type]} · {p.square.toUpperCase()}
                          {teamTurn && (
                            <small>
                              {legalFrom(p.square)
                                ? "Can move now"
                                : "No legal move"}
                            </small>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : modal === "appearance" ? (
                <AppearanceSettings
                  appearance={appearance}
                  onChange={setAppearance}
                  onClose={() => setModal(null)}
                />
              ) : promotion ? (
                <>
                  <div className="eyebrow">A NEW CHAPTER</div>
                  <h2>Choose your promotion.</h2>
                  <div className="promotion-options">
                    {["q", "r", "b", "n"].map((type) => (
                      <button key={type} onClick={() => sendMove(type)}>
                        <Piece type={type} color={mine.color} />
                        {labels[type]}
                      </button>
                    ))}
                  </div>
                </>
              ) : modal === "change-mode" ? (
                <>
                  <h2>
                    Switch to {modes.find((m) => m.id === nextMode)?.title}?
                  </h2>
                  <p>Everyone will need to pick their pieces again.</p>
                  <button
                    className="primary full"
                    onClick={() =>
                      emit("controlMode", { mode: nextMode }, openPicker)
                    }
                  >
                    Change mode
                  </button>
                  <button
                    className="text-button full"
                    onClick={() => setModal(null)}
                  >
                    Keep current mode
                  </button>
                </>
              ) : modal === "pieces" ? (
                <PiecePicker
                  key={game.controlMode}
                  mode={game.controlMode}
                  {...{ game, owned, labels, claim, inspect, name, setName }}
                />
              ) : modal === "rules" ? (
                <>
                  <div className="eyebrow">SILENT TEAM CHESS</div>
                  <h2>How to play</h2>
                  <ol className="rules">
                    <li>
                      <strong>Pick your pieces.</strong> The host chooses a mode
                      for everyone. Play one piece, two to four pieces, or all
                      pieces of one type on your side. Tap a person icon to see
                      who plays that piece. Bots play the rest.
                    </li>
                    <li>
                      <strong>Keep your plans to yourself.</strong> There’s no
                      team chat. Coordinate by reading the board.
                    </li>
                    <li>
                      <strong>The first legal move takes the turn.</strong>{" "}
                      Select any of your pieces and choose a highlighted square.
                      The move plays immediately.
                    </li>
                    <li>
                      <strong>Watch your shared clock.</strong> Waiting for a
                      teammate uses your team’s time. Running out loses the
                      match.
                    </li>
                    <li>
                      <strong>Lost all your pieces?</strong> Tap a + on your
                      team to take over an available AI piece. The clock keeps
                      running.
                    </li>
                    <li>
                      <strong>Standard chess rules apply.</strong> Checkmate,
                      castling, en passant and promotion are all supported.
                    </li>
                    <li>
                      <strong>Make team decisions together.</strong> All humans
                      on a team must resign for it to lose. Every human in the
                      match must agree to a draw. AI abstains.
                    </li>
                  </ol>
                  <p className="analysis-note">
                    Only spectators can see AI plans during play. Everyone can
                    review the game afterward.
                  </p>
                </>
              ) : modal === "room" ? (
                <>
                  <div className="eyebrow">ROOMS</div>
                  <h2>Join or create a room</h2>
                  <div className="current-room">
                    <span>CURRENT ROOM</span>
                    <strong>{game.id}</strong>
                    <button className="outline-button" onClick={copy}>
                      {copied ? <Check size={14} /> : <Copy size={14} />} Copy
                      invite
                    </button>
                  </div>
                  <label className="field-label">
                    Join another room
                    <input
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase())
                      }
                      placeholder="6-character room code"
                      maxLength={6}
                    />
                  </label>
                  <button
                    className="primary full"
                    disabled={joinCode.length !== 6}
                    onClick={() =>
                      socket.emit(
                        "join",
                        {
                          room: joinCode,
                          playerId: playerToken,
                          name: localStorage.getItem("hc-name"),
                        },
                        (r) => {
                          if (r.error) setError(r.error);
                          else {
                            setError("");
                            setPlayerId(r.playerId);
                            setName(r.name);
                            history.replaceState({}, "", `?room=${r.room}`);
                            setModal(null);
                          }
                        },
                      )
                    }
                  >
                    Join room
                    <ArrowRight size={16} />
                  </button>
                  <button className="text-button full" onClick={newRoom}>
                    Create a fresh room
                  </button>
                  <div className="room-links">
                    <button onClick={() => setModal("rules")}>
                      How to play <ArrowUpRight size={12} />
                    </button>
                    <button onClick={openHistory}>
                      Your games <History size={12} />
                    </button>
                  </div>
                </>
              ) : modal === "history" ? (
                <>
                  <div className="eyebrow">YOUR TIME AT THE BOARD</div>
                  <h2>Past games.</h2>
                  <p>Saved on this browser. Export to take a game with you.</p>
                  {saved.length ? (
                    saved.map((g) => (
                      <div className="saved-game" key={g.id}>
                        <div>
                          <strong>
                            {g.result.winner
                              ? `${g.result.winner === "w" ? "White" : "Black"} won`
                              : "Draw"}{" "}
                            · {g.result.reason}
                          </strong>
                          <small>
                            {new Date(g.date).toLocaleDateString()} · Room{" "}
                            {g.room} · {g.history.length} moves
                          </small>
                          <details className="record-detail">
                            <summary>View move record</summary>
                            <p>
                              {g.history
                                .map(
                                  (m, i) =>
                                    `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ""}${m.san}`,
                                )
                                .join(" ") || "No moves played."}
                            </p>
                          </details>
                        </div>
                        <button
                          className="icon-button"
                          title="Export game JSON"
                          onClick={() => download(g)}
                        >
                          <Download size={18} />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="empty-state">
                      <History size={27} />
                      <p>Your story starts here.</p>
                      <small>
                        Completed games will be saved automatically.
                      </small>
                    </div>
                  )}
                </>
              ) : modal === "resign" || modal === "draw" ? (
                <>
                  <div className="eyebrow">A TEAM DECISION</div>
                  <h2>
                    {modal === "resign"
                      ? "Ready to resign?"
                      : "Call it a draw?"}
                  </h2>
                  <p>
                    {modal === "resign"
                      ? "Your team loses only when every human on your team has resigned. Your vote cannot be undone this match."
                      : "The game ends in a draw when every human on both teams agrees. AI pieces abstain."}
                  </p>
                  <button
                    className="primary full"
                    onClick={() => emit(modal, {}, () => setModal(null))}
                  >
                    {modal === "resign"
                      ? "Confirm resignation"
                      : "Agree to a draw"}
                    <Check size={16} />
                  </button>
                </>
              ) : (
                <>
                  <h2>Invite your team.</h2>
                  <input
                    className="invite-url"
                    readOnly
                    value={location.href}
                    onFocus={(e) => e.target.select()}
                  />
                </>
              )}
            </section>
          </div>
        )}
      </>
    </AppearanceContext.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
