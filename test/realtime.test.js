import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { io } from "socket.io-client";
import { randomUUID } from "node:crypto";
const call = (s, event, data = {}) =>
  new Promise((resolve, reject) =>
    s
      .timeout(5000)
      .emit(event, data, (err, r) => (err ? reject(err) : resolve(r))),
  );
function until(socket, predicate) {
  if (predicate(socket.state)) return Promise.resolve(socket.state);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      socket.off("state", fn);
      reject(Error("Timed out waiting for state"));
    }, 7000);
    const fn = (state) => {
      if (predicate(state)) {
        clearTimeout(t);
        socket.off("state", fn);
        resolve(state);
      }
    };
    socket.on("state", fn);
  });
}
test(
  "real rooms enforce admin, races, spectator privacy, engine analysis and unanimous draws",
  { timeout: 20000 },
  async () => {
    const child = spawn(process.execPath, ["server/index.js"], {
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: "3097",
        AI_DEFAULT_MODE: "demo",
        OPENAI_API_KEY: "sk-ignored-test-environment-key",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const clients = [];
    try {
      await new Promise((resolve, reject) => {
        child.once("error", reject);
        child.once("exit", (code) => reject(Error(`Server exited: ${code}`)));
        child.stdout.on("data", (data) => {
          if (data.toString().includes("running")) resolve();
        });
      });
      const connect = async () => {
        const s = io("http://localhost:3097", {
          forceNew: true,
          transports: ["websocket"],
        });
        clients.push(s);
        s.on("state", (state) => (s.state = state));
        await new Promise((resolve) => s.on("connect", resolve));
        return s;
      };
      const admin = await connect(),
        aToken = randomUUID(),
        a = await call(admin, "join", { playerId: aToken });
      const second = await connect(),
        b = await call(second, "join", {
          room: a.room,
          playerId: randomUUID(),
        });
      const black = await connect(),
        c = await call(black, "join", { room: a.room, playerId: randomUUID() });
      assert.deepEqual([a.name, b.name, c.name], ["Player 1", "Player 2", "Player 3"]);
      const reconnect = await connect();
      const samePlayer = await call(reconnect, "join", { room: a.room, playerId: aToken });
      assert.equal(samePlayer.name, a.name);
      reconnect.close();
      assert.equal((await call(admin, "rename", { name: "Alex" })).name, "Alex");
      assert.equal((await call(second, "rename", { name: "alex" })).name, "alex 2");
      const spectator = await connect();
      await call(spectator, "join", { room: a.room, playerId: randomUUID() });
      assert.equal(
        (await call(second, "start", { duration: 300 })).error,
        "Only the host can start the match.",
      );
      assert.equal(
        (await call(admin, "join", { room: a.room, playerId: aToken })).room,
        a.room,
      );
      assert.match((await call(second, "controlMode", { mode: "type" })).error, /Only the host/);
      await call(admin, "controlMode", { mode: "group" });
      await until(second, state => state?.controlMode === "group");
      assert.ok((await call(second, "claim", { pieceId: "d2", mode: "single" })).error);
      await call(second, "claim", { pieceId: "d2", pieceIds: ["d2", "g1"] });
      assert.equal(second.state.pieces.filter(p => p.owner === b.playerId).length, 2);
      await call(admin, "controlMode", { mode: "single" });
      await until(second, state => state?.controlMode === "single");
      assert.ok(second.state.pieces.every(p => !p.owner));
      await call(admin, "claim", { pieceId: "e2", name: "Admin" });
      await call(second, "claim", { pieceId: "d2", name: "Second" });
      await call(black, "claim", { pieceId: "e7", name: "Black" });
      assert.equal(
        (await call(second, "configure", { duration: 60 })).error,
        "Only the host can set the clock or AI mode.",
      );
      await call(admin, "configure", { aiMode: "openai" });
      assert.match((await call(admin, "start", { duration: 300 })).error, /API key/);
      assert.match((await call(second, "start", {
        duration: 300,
        apiKey: "sk-test-guest-key-123456789",
      })).error, /Only the host/);
      assert.equal(admin.state.ai.ready, false);
      await call(admin, "configure", { duration: 180, aiMode: "demo" });
      await until(spectator, (s) => s?.clocks.w === 180000);
      await call(admin, "start", { duration: 300 });
      assert.match((await call(admin, "controlMode", { mode: "type" })).error, /locked/);
      const state = await until(spectator, (s) => s?.analysis?.engine === true);
      assert.ok(state.analysis.suggestions.length > 0);
      assert.ok(state.analysis.plans.length > 0);
      assert.equal(admin.state.analysis, null);
      assert.equal(second.state.analysis, null);
      await call(admin, "intent", { to: "e4" });
      await until(
        spectator,
        (s) => s?.analysis?.intents?.[a.playerId]?.to === "e4",
      );
      assert.equal(second.state.analysis, null);
      const version = admin.state.version;
      const first = await call(admin, "move", {
        from: "e2",
        to: "e4",
        version,
      });
      assert.equal(first.ok, true);
      const stale = await call(second, "move", {
        from: "d2",
        to: "d4",
        version,
      });
      assert.match(stale.error, /moved first/);
      assert.equal(
        (
          await call(admin, "move", {
            from: "e7",
            to: "e5",
            version: version + 1,
          })
        ).error,
        "You can only move your own piece.",
      );
      await until(spectator, (s) => s?.history[0]?.evaluationLoss != null);
      assert.equal(spectator.state.history.length, 1);
      assert.equal("engineBefore" in spectator.state.history[0], false);
      await call(admin, "draw");
      assert.equal(admin.state.status, "playing");
      await call(second, "draw");
      assert.equal(second.state.status, "playing");
      await call(black, "draw");
      await until(spectator, (s) => s?.status === "finished");
      assert.equal(spectator.state.result.reason, "Draw by agreement");
      await call(admin, "reset");
      await until(spectator, (s) => s?.status === "lobby");
      assert.equal(spectator.state.history.length, 0);
      assert.equal(
        spectator.state.pieces.find((p) => p.id === "e2").owner,
        a.playerId,
      );
      await call(admin, "claim", { pieceId: null });
      await call(second, "claim", { pieceId: null });
      await call(black, "claim", { pieceId: null });
      await call(admin, "start", { duration: 60 });
      await until(spectator, (s) => s?.history.length > 0);
      assert.equal(spectator.state.turn, "b");
      assert.equal(spectator.state.history[0].color, "w");
    } finally {
      for (const s of clients) s.disconnect();
      child.kill("SIGTERM");
    }
  },
);
