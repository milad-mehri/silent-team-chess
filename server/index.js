import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { randomBytes, createHash } from "node:crypto";
import {
  createGame,
  playerName,
  setControlMode,
  claim,
  start,
  move,
  tick,
  snapshot,
  vote,
  analysis,
} from "./game.js";
import { SpectatorEngine } from "./engine.js";
import { readAIConfig, publicAIConfig } from "./ai-config.js";
import { createPieceDecider } from "./piece-model.js";
import { PieceAgents } from "./piece-agents.js";
const aiConfig = readAIConfig();
const engine = new SpectatorEngine();
function analyzeRoom(g) {
  if (g.status !== "playing" || g.analysisVersion === g.version) return;
  const version = g.version;
  g.analysisVersion = version;
  engine
    .analyze(
      g.chess.fen(),
      () => g.version === version && g.status === "playing",
    )
    .then((result) => {
      if (g.version !== version || g.status !== "playing") return;
      if (!result?.suggestions.length) {
        if (g.ai.mode === "demo") agents.engineFailed(g);
        return;
      }
      g.engineInfo = { ...result, version };
      const last = g.history.at(-1);
      if (last?.engineBefore != null && result.score != null)
        last.evaluationLoss = Math.max(
          0,
          (last.engineBefore + result.score) / 100,
        );
      if (g.ai.mode === "demo") agents.sync(g);
      broadcast(g);
    });
}
const app = express(),
  server = createServer(app),
  io = new Server(server),
  rooms = new Map();
const broadcast = (g) => {
  if (!g) return;
  if (g.status === "finished" || g.ai.blocked) matchDeciders.delete(g);
  const state = snapshot(g),
    suggestions =
      g.engineInfo?.version === g.version
        ? g.engineInfo.suggestions
        : analysis(g).map(({ score, ...entry }) => entry);
  for (const [sid, p] of g.players) {
    const spectator =
      g.status === "finished" || !g.pieces.some((x) => x.owner === p.id);
    io.to(sid).emit("state", {
      ...state,
      yourName: g.playerNames.get(p.id),
      analysis: spectator
        ? {
            engine: g.engineInfo?.version === g.version,
            suggestions,
            plans: g.plans,
            intents: g.intents,
            frames: g.history.map((h) => h.spectatorFrame || null),
          }
        : null,
    });
  }
};
// Keep credentials outside game state, snapshots and spectator history.
const matchDeciders = new WeakMap();
const agents = new PieceAgents({
  config: aiConfig,
  analyzeBots: (fen, current, moves) => engine.analyze(fen, current, moves),
  decide(observation, options, game) {
    const decide = matchDeciders.get(game);
    if (!decide) throw Error("No match API key.");
    return decide(observation, options);
  },
  onChange: broadcast,
  onMove(g, candidate, version) {
    try {
      move(g, null, candidate.from, candidate.to, candidate.promotion, version);
    } catch {
      /* Clock expiry or a competing move can invalidate a result. */
    }
    bots(g);
    broadcast(g);
  },
});
function bots(g) {
  analyzeRoom(g);
  agents.sync(g);
}
io.on("connection", (socket) => {
  let current = null,
    player = null;
  socket.on("join", ({ room, playerId, name } = {}, ack) => {
    if (room && (typeof room !== "string" || !rooms.has(room.toUpperCase()))) {
      ack?.({ error: "This room was not found. Check the room code." });
      return;
    }
    if (current && room?.toUpperCase() === current.id) {
      ack?.({
        room: current.id,
        playerId: player,
        name: current.playerNames.get(player),
      });
      broadcast(current);
      return;
    }
    if (current) {
      const old = current;
      socket.leave(old.id);
      old.players.delete(socket.id);
      if (![...old.players.values()].some((p) => p.id === player)) {
        for (const p of old.pieces)
          if (p.owner === player) {
            p.owner = null;
            p.name = null;
          }
        if (old.host === player)
          old.host = [...old.players.values()][0]?.id || null;
      }
      if (!old.players.size) {
        matchDeciders.delete(old);
        agents.stop(old);
        rooms.delete(old.id);
      } else {
        bots(old);
        broadcast(old);
      }
    }
    const token =
      typeof playerId === "string" && /^[\w-]{8,80}$/.test(playerId)
        ? playerId
        : socket.id;
    player = createHash("sha256").update(token).digest("hex").slice(0, 24);
    let g = typeof room === "string" ? rooms.get(room.toUpperCase()) : null;
    if (room && !g) {
      current = null;
      ack?.({ error: "This room was not found. Create a new room to play." });
      return;
    }
    if (!g) {
      const id = randomBytes(3).toString("hex").toUpperCase();
      g = createGame(id, player, publicAIConfig(aiConfig));
      rooms.set(id, g);
    }
    current = g;
    const displayName = playerName(g, player, name);
    g.players.set(socket.id, { id: player });
    socket.join(g.id);
    ack?.({ room: g.id, playerId: player, name: displayName });
    broadcast(g);
  });
  const handle = (event, fn) =>
    socket.on(event, (data, ack) => {
      try {
        if (!current) throw Error("Join a room first.");
        fn(current, data || {});
        broadcast(current);
        ack?.({ ok: true, name: current.playerNames.get(player) });
      } catch (e) {
        ack?.({ error: e.message });
        broadcast(current);
      }
    });
  handle("intent", (g, d) => {
    const p = g.pieces.find(
      (x) => x.owner === player && (d.from ? x.square === d.from : x.square),
    );
    if (
      d.to &&
      !g.chess
        .moves({ verbose: true })
        .some((m) => m.from === p?.square && m.to === d.to)
    )
      throw Error("Preview a legal destination.");
    if (
      g.status === "playing" &&
      p?.square &&
      !g.resigned.includes(player) &&
      p.color === g.chess.turn()
    )
      g.intents[player] = { name: p.name, from: p.square, to: d.to || null };
  });
  handle("resign", (g) => {
    vote(g, player, "resign");
    bots(g);
  });
  handle("draw", (g) => {
    vote(g, player, "draw");
    if (g.status === "finished") agents.stop(g);
  });
  handle("rename", (g, d) => {
    if (g.status !== "lobby") throw Error("Change your name before the match.");
    const name = playerName(g, player, d.name);
    for (const p of g.pieces) if (p.owner === player) p.name = name;
  });
  handle("claim", (g, d) => {
    claim(g, player, d.pieceId, d.name, d.mode, d.pieceIds);
    if (g.status === "playing") bots(g);
  });
  handle("controlMode", (g, d) => setControlMode(g, player, d.mode, d.pieceLimit));
  handle("configure", (g, d) => {
    if (player !== g.host)
      throw Error("Only the host can set the clock or AI mode.");
    if (g.status !== "lobby")
      throw Error("Room settings are locked during a match.");
    if (d.duration != null && ![60, 180, 300, 600].includes(Number(d.duration)))
      throw Error("Choose a supported clock.");
    if (d.aiMode != null && !["openai", "demo"].includes(d.aiMode))
      throw Error("Choose a supported AI mode.");
    if (d.duration != null) {
      g.duration = Number(d.duration) * 1000;
      g.clocks = { w: g.duration, b: g.duration };
    }
    if (d.aiMode != null) g.ai.mode = d.aiMode;
  });
  handle("start", (g, d) => {
    if (player !== g.host) throw Error("Only the host can start the match.");
    if (g.status !== "lobby") throw Error("This match has already started.");
    const needsKey = g.ai.mode === "openai" && g.pieces.some((p) => !p.owner);
    const apiKey = typeof d.apiKey === "string" ? d.apiKey.trim() : "";
    if (needsKey && !/^sk-[A-Za-z0-9_-]{16,512}$/.test(apiKey))
      throw Error("Paste a valid OpenAI API key or choose free bots.");
    const decide = needsKey
      ? createPieceDecider({ ...aiConfig, apiKey })
      : null;
    g.ai.ready = Boolean(decide);
    try {
      start(g, player, Number(d.duration));
    } catch (error) {
      g.ai.ready = false;
      throw error;
    }
    if (decide) matchDeciders.set(g, decide);
    bots(g);
  });
  handle("move", (g, d) => {
    move(g, player, d.from, d.to, d.promotion, d.version);
    bots(g);
  });
  handle("reset", (g) => {
    if (player !== g.host) throw Error("Only the host can reset the room.");
    if (g.status === "playing")
      throw Error("Finish the current match before resetting.");
    matchDeciders.delete(g);
    agents.stop(g);
    const next = createGame(g.id, g.host, {
      ...publicAIConfig(aiConfig),
      mode: g.ai.mode,
    });
    next.players = g.players;
    next.controlMode = g.controlMode;
    next.pieceLimit = g.pieceLimit;
    next.playerNames = g.playerNames;
    for (const p of next.pieces) {
      const old = g.pieces.find((x) => x.id === p.id);
      if (old.control !== next.controlMode) continue;
      p.owner = old.owner;
      p.name = old.name;
      if (old.owner) p.control = old.control;
    }
    Object.assign(g, next);
  });
  socket.on("disconnect", () => {
    if (!current) return;
    const g = current;
    g.players.delete(socket.id);
    broadcast(g);
    setTimeout(() => {
      if (![...g.players.values()].some((p) => p.id === player)) {
        for (const p of g.pieces)
          if (p.owner === player) {
            p.owner = null;
            p.name = null;
          }
        if (g.host === player) g.host = [...g.players.values()][0]?.id || null;
        if (!g.players.size) {
          matchDeciders.delete(g);
          agents.stop(g);
          rooms.delete(g.id);
        } else {
          bots(g);
          broadcast(g);
        }
      }
    }, 20000);
  });
});
setInterval(() => {
  for (const g of rooms.values())
    if (g.status === "playing") {
      tick(g);
      broadcast(g);
      if (g.status === "finished") agents.stop(g);
    }
}, 200);
if (process.env.NODE_ENV === "production") {
  app.use(express.static("dist"));
  app.get("/{*path}", (_, res) =>
    res.sendFile(new URL("../dist/index.html", import.meta.url).pathname),
  );
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
  console.log(
    `Silent Team Chess is running at http://localhost:${server.address().port}`,
  ),
);

for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    agents.close();
    engine.close();
    io.close();
    server.close();
    process.exit(0);
  });
