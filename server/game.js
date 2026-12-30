import { Chess } from "chess.js";
import { randomUUID } from "node:crypto";
import { publicAIConfig, readAIConfig } from "./ai-config.js";
export const names = {
  p: "Pawn",
  r: "Rook",
  n: "Knight",
  b: "Bishop",
  q: "Queen",
  k: "King",
};
export function createGame(id, host, ai = publicAIConfig(readAIConfig({}))) {
  const chess = new Chess();
  return {
    id,
    host,
    chess,
    pieces: chess
      .board()
      .flat()
      .filter(Boolean)
      .map((p) => ({ ...p, id: p.square, owner: null, name: null })),
    status: "lobby",
    duration: 300000,
    clocks: { w: 300000, b: 300000 },
    lastTick: Date.now(),
    version: 0,
    history: [],
    result: null,
    players: new Map(),
    ai: { ...ai },
    agentMemory: new Map(),
    agentStyles: new Map(),
    plans: [],
    intents: {},
    resigned: [],
    drawVotes: [],
    turnStarted: Date.now(),
    engineInfo: null,
    analysisVersion: null,
  };
}
export function tick(g, now = Date.now()) {
  if (g.status !== "playing") return;
  const side = g.chess.turn();
  g.clocks[side] = Math.max(0, g.clocks[side] - (now - g.lastTick));
  g.lastTick = now;
  if (!g.clocks[side]) {
    g.status = "finished";
    g.result = { winner: side === "w" ? "b" : "w", reason: "Time ran out" };
    g.version++;
  }
}
export function claim(g, player, pieceId, name) {
  const p = g.pieces.find((x) => x.id === pieceId);
  if (g.status !== "lobby") {
    const old = g.pieces.find((x) => x.owner === player);
    if (
      g.status !== "playing" ||
      !old ||
      old.square ||
      g.resigned.includes(player)
    )
      throw Error("Only captured players can take over a piece during play.");
    if (!p?.square || p.owner || p.color !== old.color)
      throw Error("Choose an available AI piece on your team.");
    p.owner = player;
    p.name = old.name;
    old.owner = null;
    old.name = null;
    g.intents = {};
    return;
  }
  if (pieceId && !p) throw Error("That piece does not exist.");
  if (p?.owner && p.owner !== player)
    throw Error("That piece has already been claimed.");
  for (const x of g.pieces)
    if (x.owner === player) {
      x.owner = null;
      x.name = null;
    }
  if (p) {
    p.owner = player;
    p.name =
      String(name || "Player")
        .trim()
        .slice(0, 24) || "Player";
  }
}
export function start(g, player, duration) {
  if (player !== g.host) throw Error("Only the host can start the match.");
  if (g.status !== "lobby") throw Error("This match has already started.");
  if (![60, 180, 300, 600].includes(duration))
    throw Error("Choose a supported clock.");
  if (g.ai.mode === "openai" && !g.ai.ready && g.pieces.some((p) => !p.owner))
    throw Error(
      "OpenAI is not connected. Add the server API key or explicitly choose Local demo.",
    );
  g.duration = duration * 1000;
  g.clocks = { w: g.duration, b: g.duration };
  g.lastTick = Date.now();
  g.status = "playing";
  g.turnStarted = Date.now();
  g.version++;
}
export function move(
  g,
  player,
  from,
  to,
  promotion = "q",
  version = g.version,
  now = Date.now(),
) {
  tick(g, now);
  if (g.status !== "playing") throw Error("The match is not running.");
  if (version !== g.version)
    throw Error("Another piece moved first. Wait for your next turn.");
  const piece = g.pieces.find((p) => p.square === from);
  const botControls =
    player === null && (!piece?.owner || g.resigned.includes(piece.owner));
  if (!piece || (!botControls && piece.owner !== player))
    throw Error("You can only move your own piece.");
  if (player && g.resigned.includes(player))
    throw Error("You have resigned. AI is controlling your piece.");
  let m;
  try {
    m = g.chess.move({ from, to, promotion });
  } catch {
    throw Error("That move is not legal.");
  }
  if (!m) throw Error("That move is not legal.");
  if (m.captured) {
    const sq = m.flags.includes("e") ? `${to[0]}${from[1]}` : to;
    const victim = g.pieces.find((p) => p.square === sq);
    if (victim) victim.square = null;
  }
  piece.square = to;
  if (m.promotion) piece.type = m.promotion;
  if (m.flags.includes("k") || m.flags.includes("q")) {
    const rank = from[1],
      rook = g.pieces.find(
        (p) => p.square === `${m.flags.includes("k") ? "h" : "a"}${rank}`,
      );
    if (rook) rook.square = `${m.flags.includes("k") ? "f" : "d"}${rank}`;
  }
  g.version++;
  g.history.push({
    id: randomUUID(),
    san: m.san,
    color: m.color,
    from,
    to,
    piece: piece.type,
    name: player ? piece.name : `AI ${names[piece.type]}`,
    actorId: player || `ai-${piece.id}`,
    controller: player ? "human" : "ai",
    pieceId: piece.id,
    waitMs: now - g.turnStarted,
    captured: m.captured || null,
    spectatorFrame: {
      plans: structuredClone(g.plans),
      intents: structuredClone(g.intents),
      pieces: structuredClone(g.pieces),
    },
    engineBefore:
      g.engineInfo?.version === g.version - 1 ? g.engineInfo.score : null,
  });
  g.lastTick = now;
  g.turnStarted = now;
  g.intents = {};
  if (g.chess.isGameOver()) {
    g.status = "finished";
    g.result = {
      winner: g.chess.isCheckmate()
        ? g.chess.turn() === "w"
          ? "b"
          : "w"
        : null,
      reason: g.chess.isCheckmate()
        ? "Checkmate"
        : g.chess.isStalemate()
          ? "Stalemate"
          : g.chess.isThreefoldRepetition()
            ? "Threefold repetition"
            : g.chess.isInsufficientMaterial()
              ? "Insufficient material"
              : "Draw",
    };
  }
  return m;
}
export function vote(g, player, kind) {
  tick(g);
  if (g.status !== "playing") throw Error("Start a match first.");
  const piece = g.pieces.find((p) => p.owner === player);
  if (!piece) throw Error("Only players can vote.");
  const humans = [
    ...new Set(
      g.pieces
        .filter((p) => p.owner && (kind === "draw" || p.color === piece.color))
        .map((p) => p.owner),
    ),
  ];
  const votes = kind === "draw" ? g.drawVotes : g.resigned;
  if (!votes.includes(player)) votes.push(player);
  if (humans.every((p) => votes.includes(p))) {
    g.status = "finished";
    g.result = {
      winner: kind === "draw" ? null : piece.color === "w" ? "b" : "w",
      reason: kind === "draw" ? "Draw by agreement" : "Team resignation",
    };
    g.version++;
  }
}
export function analysis(g) {
  const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  return g.chess
    .moves({ verbose: true })
    .map((m) => ({
      from: m.from,
      to: m.to,
      san: m.san,
      score:
        (values[m.captured] || 0) +
        (m.promotion ? 800 : 0) +
        (m.san.includes("#") ? 100000 : m.san.includes("+") ? 45 : 0) +
        (["d4", "d5", "e4", "e5"].includes(m.to) ? 20 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
export function snapshot(g) {
  return {
    id: g.id,
    serverNow: Date.now(),
    ai: { ...g.ai },
    host: g.host,
    resigned: g.resigned,
    drawVotes: g.drawVotes,
    turnStarted: g.turnStarted,
    pieces: g.pieces,
    status: g.status,
    duration: g.duration,
    clocks: g.clocks,
    version: g.version,
    history: g.history.map(
      ({ engineBefore, spectatorFrame, ...entry }) => entry,
    ),
    result: g.result,
    turn: g.chess.turn(),
    check: g.chess.isCheck(),
    legal:
      g.status === "playing"
        ? g.chess
            .moves({ verbose: true })
            .map((m) => ({ from: m.from, to: m.to, promotion: m.promotion }))
        : [],
    players: g.players.size,
  };
}
