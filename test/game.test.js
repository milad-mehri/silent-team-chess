import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  claim,
  setControlMode,
  start,
  move,
  tick,
  vote,
  analysis,
  snapshot,
} from "../server/game.js";
const demoAI = {
  mode: "demo",
  model: "test",
  ready: false,
  requestLimit: 100,
  requests: 0,
  tokens: 0,
  blocked: false,
  error: null,
};
function game() {
  const g = createGame("ROOM", "host", demoAI);
  start(g, "host", 300);
  return g;
}
const play = (g, from, to, promotion) =>
  move(
    g,
    g.pieces.find((p) => p.square === from).owner,
    from,
    to,
    promotion,
    g.version,
    g.lastTick + 100,
  );
test("one piece per player and exclusive seats", () => {
  const g = createGame("ROOM", "host", demoAI);
  claim(g, "p", "d1", "Queen");
  claim(g, "p", "e2", "Pawn");
  assert.equal(g.pieces.filter((p) => p.owner === "p").length, 1);
  assert.equal(g.pieces.find((p) => p.id === "d1").owner, null);
  assert.throws(() => claim(g, "other", "e2", "Other"));
  assert.throws(() => claim(g, "p", "z1", "Invalid"));
  assert.equal(g.pieces.find((p) => p.id === "e2").owner, "p");
});
test("only admin starts and seats lock afterward", () => {
  const g = createGame("ROOM", "host", demoAI);
  assert.throws(() => start(g, "guest", 300));
  assert.throws(() => start(g, "host", 99));
  start(g, "host", 300);
  assert.throws(() => claim(g, "p", "e2", "P"));
});
test("first valid move wins, stale requests do not change the board", () => {
  const g = game(),
    v = g.version;
  play(g, "e2", "e4");
  assert.throws(
    () => move(g, null, "d2", "d4", "q", v, g.lastTick + 1),
    /moved first/,
  );
  assert.equal(g.history.length, 1);
  assert.equal(g.chess.turn(), "b");
  assert.equal(g.history[0].waitMs, 100);
});
test("players cannot move other pieces and illegal moves do not consume a turn", () => {
  const g = createGame("ROOM", "host", demoAI);
  claim(g, "player", "e2", "P");
  start(g, "host", 300);
  assert.throws(() => move(g, "player", "d2", "d4"));
  assert.throws(() => move(g, "player", "e2", "e5"));
  assert.equal(g.version, 1);
  assert.equal(g.history.length, 0);
});
test("only active team loses clock time and expiry rejects moves", () => {
  const g = game(),
    t = g.lastTick;
  tick(g, t + 1000);
  assert.equal(g.clocks.w, 299000);
  assert.equal(g.clocks.b, 300000);
  assert.throws(() => move(g, null, "e2", "e4", "q", g.version, t + 300001));
  assert.equal(g.status, "finished");
  assert.equal(g.result.winner, "b");
});
test("en passant keeps persistent seat identities in sync", () => {
  const g = game();
  for (const [from, to] of [
    ["e2", "e4"],
    ["a7", "a6"],
    ["e4", "e5"],
    ["d7", "d5"],
    ["e5", "d6"],
  ])
    play(g, from, to);
  assert.equal(g.pieces.find((p) => p.id === "d7").square, null);
  assert.equal(g.pieces.find((p) => p.id === "e2").square, "d6");
  assert.equal(g.history.at(-1).captured, "p");
});
test("castling moves the independently controlled rook too", () => {
  const g = game();
  for (const [from, to] of [
    ["e2", "e4"],
    ["e7", "e5"],
    ["g1", "f3"],
    ["b8", "c6"],
    ["f1", "c4"],
    ["g8", "f6"],
    ["e1", "g1"],
  ])
    play(g, from, to);
  assert.equal(g.pieces.find((p) => p.id === "h1").square, "f1");
  assert.equal(g.pieces.find((p) => p.id === "e1").square, "g1");
});
test("promotion keeps the same owner and seat", () => {
  const g = game();
  g.chess.load("7k/P7/8/8/8/8/8/7K w - - 0 1");
  g.pieces = g.chess
    .board()
    .flat()
    .filter(Boolean)
    .map((p) => ({
      ...p,
      id: p.square,
      owner: p.square === "a7" ? "person" : null,
      name: null,
    }));
  play(g, "a7", "a8", "n");
  assert.equal(g.pieces.find((p) => p.id === "a7").type, "n");
  assert.equal(g.pieces.find((p) => p.id === "a7").owner, "person");
});
test("checkmate ends the game", () => {
  const g = game();
  for (const [from, to] of [
    ["f2", "f3"],
    ["e7", "e5"],
    ["g2", "g4"],
    ["d8", "h4"],
  ])
    play(g, from, to);
  assert.equal(g.result.reason, "Checkmate");
  assert.equal(g.result.winner, "b");
});
test("resignation requires every human on the resigning team including captured players", () => {
  const g = createGame("ROOM", "host", demoAI);
  claim(g, "a", "d1", "A");
  claim(g, "b", "e2", "B");
  claim(g, "c", "d8", "C");
  start(g, "host", 300);
  vote(g, "a", "resign");
  assert.equal(g.status, "playing");
  g.pieces.find((p) => p.owner === "b").square = null;
  vote(g, "b", "resign");
  assert.equal(g.result.winner, "b");
});
test("draw needs every human on both teams, spectators cannot vote", () => {
  const g = createGame("ROOM", "host", demoAI);
  claim(g, "a", "d1", "A");
  claim(g, "b", "d8", "B");
  start(g, "host", 300);
  assert.throws(() => vote(g, "watcher", "draw"));
  vote(g, "a", "draw");
  vote(g, "a", "draw");
  assert.equal(g.drawVotes.length, 1);
  assert.equal(g.status, "playing");
  vote(g, "b", "draw");
  assert.equal(g.result.winner, null);
  assert.equal(g.result.reason, "Draw by agreement");
});
test("spectator suggestions are legal moves", () => {
  const g = game();
  const legal = g.chess.moves();
  assert.ok(analysis(g).every((m) => legal.includes(m.san)));
});
test("a resigned player cannot move but AI can take over their piece", () => {
  const g = createGame("ROOM", "host", demoAI);
  claim(g, "a", "e2", "A");
  claim(g, "b", "d2", "B");
  start(g, "host", 300);
  vote(g, "a", "resign");
  assert.throws(() => move(g, "a", "e2", "e4"), /resigned/);
  move(g, null, "e2", "e4");
  assert.equal(g.history[0].pieceId, "e2");
  assert.equal(g.history[0].controller, "ai");
  assert.equal(g.history[0].actorId, "ai-e2");
});

test("captured players can take over only a free AI piece on their team", () => {
  const g = createGame("ROOM", "host", demoAI);
  claim(g, "host", "e2", "Host");
  claim(g, "guest", "d7", "Guest");
  start(g, "host", 300);
  move(g, "host", "e2", "e4");
  move(g, "guest", "d7", "d5");
  move(g, "host", "e4", "d5");
  assert.equal(g.pieces.find((p) => p.id === "d7").square, null);
  assert.throws(() => claim(g, "guest", "a2"), /available AI/);
  assert.throws(() => claim(g, "host", "a2"), /Only captured/);
  claim(g, "guest", "g8");
  assert.equal(g.pieces.find((p) => p.id === "g8").owner, "guest");
  assert.equal(g.status, "playing");
  move(g, "guest", "g8", "f6");
});

test("mixed selections are atomic and stay on one team", () => {
  const g = createGame("ROOM", "host", demoAI);
  setControlMode(g, "host", "group");
  claim(g, "one", "e2", "Alex", "group", ["e2", "g1"]);
  claim(g, "two", "d2", "Mia", "group", ["d2", "c2"]);
  for (const ids of [["e2", "d2"], ["e2", "e7"], ["e2", "e2"], ["a2", "b2", "c2", "e2", "f2"]])
    assert.throws(() => claim(g, "one", ids[0], "Alex", "group", ids));
  assert.throws(() => claim(g, "one", "e2", "Alex", "type"));
  assert.deepEqual(g.pieces.filter(p => p.owner === "one").map(p => p.id), ["e2", "g1"]);
  start(g, "host", 300);
  move(g, "one", "g1", "f3");
  play(g, "d7", "d5");
  move(g, "one", "e2", "e4");
  assert.equal(g.history[2].actorId, g.history[0].actorId);
});

test("a type claim covers one side and takeover requires losing every piece", () => {
  const g = createGame("ROOM", "host", demoAI);
  setControlMode(g, "host", "type");
  claim(g, "one", "e2", "Alex", "type");
  const owned = g.pieces.filter(p => p.owner === "one");
  assert.equal(owned.length, 8);
  assert.ok(owned.every(p => p.color === "w" && p.type === "p"));
  start(g, "host", 300);
  for (const p of owned.slice(0, 7)) p.square = null;
  assert.throws(() => claim(g, "one", "b1", "Alex"));
  owned[7].square = null;
  claim(g, "one", "b1", "Alex");
  assert.deepEqual(g.pieces.filter(p => p.owner === "one").map(p => p.id), ["b1"]);
});

test("host sets a flexible limit from one to sixteen pieces", () => {
  const g = createGame("ROOM", "host", demoAI);
  assert.throws(() => setControlMode(g, "guest", "group", 16), /Only the host/);
  for (const n of [0, 17, 1.5, "8"])
    assert.throws(() => setControlMode(g, "host", "group", n), /limit/);
  setControlMode(g, "host", "group", 8);
  const white = g.pieces.filter(p => p.color === "w").map(p => p.id);
  claim(g, "one", white[0], "Alex", "group", white.slice(0, 8));
  assert.throws(() => claim(g, "one", white[0], "Alex", "group", white.slice(0, 9)));
  setControlMode(g, "host", "group", 16);
  assert.equal(g.pieces.filter(p => p.owner).length, 0);
  claim(g, "one", white[0], "Alex", "group", white);
  assert.equal(g.pieces.filter(p => p.owner === "one").length, 16);
  assert.equal(snapshot(g).pieceLimit, 16);
});
