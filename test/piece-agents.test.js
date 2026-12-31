import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import OpenAI from "openai";
import { Chess } from "chess.js";
import { createGame, start, move, tick, snapshot } from "../server/game.js";
import { readAIConfig, publicAIConfig } from "../server/ai-config.js";
import {
  buildObservation,
  createPieceDecider,
  validateDecision,
  PieceDecisionError,
} from "../server/piece-model.js";
import { PieceAgents, DecisionQueue } from "../server/piece-agents.js";
const config = {
  ...readAIConfig({ AI_MAX_CONCURRENT: "2" }),
  apiKey: "test-key-never-sent-to-openai",
};
const flush = () => new Promise((resolve) => setImmediate(resolve));
function fixture(botIds = ["e2"], overrides = {}) {
  const g = createGame(
    "TEST",
    "host",
    publicAIConfig({ ...config, ...overrides }),
  );
  for (const p of g.pieces)
    if (!botIds.includes(p.id)) p.owner = `human-${p.id}`;
  start(g, "host", 300);
  let time = g.lastTick,
    id = 0;
  const tasks = new Map();
  const clock = {
    now: () => time,
    schedule: (callback, delay) => {
      const handle = ++id;
      tasks.set(handle, { callback, at: time + delay });
      return handle;
    },
    cancel: (handle) => tasks.delete(handle),
    async advance(ms) {
      const target = time + ms;
      let steps = 0;
      while (true) {
        const entry = [...tasks.entries()]
          .filter(([, t]) => t.at <= target)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!entry) break;
        if (++steps > 1000) throw Error("Scheduler did not settle");
        tasks.delete(entry[0]);
        time = entry[1].at;
        entry[1].callback();
        await flush();
      }
      time = target;
      await flush();
    },
    tasks,
  };
  return { g, clock };
}
const wait = (
  move = null,
  seconds = 10,
  commentary = "I'll give the knight a moment.",
) => ({ action: "wait", move, wait_seconds: seconds, commentary });
const act = (move) => ({
  action: "move",
  move,
  wait_seconds: 2,
  commentary: "We've waited long enough. I'm going.",
});
function controller(g, clock, decide, overrides = {}) {
  let agents;
  agents = new PieceAgents({
    config,
    decide,
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    random: () => 0,
    onMove: (game, m, version) => {
      move(game, null, m.from, m.to, m.promotion, version, clock.now());
      agents.sync(game);
    },
    ...overrides,
  });
  return agents;
}
test("piece inputs contain public board facts and only that piece’s own decision record", () => {
  const { g } = fixture(["e2", "d2"]);
  g.plans = [{ secret: "DO_NOT_SHARE_TEAM_PLAN" }];
  g.intents = { secret: "DO_NOT_SHARE_HUMAN_PREVIEW" };
  g.engineInfo = { secret: "DO_NOT_SHARE_STOCKFISH" };
  g.agentMemory.set("d2", [{ secret: "DO_NOT_SHARE_OTHER_MEMORY" }]);
  g.agentMemory.set("e2", [{ action: "wait", commentary: "OWN_STATUS" }]);
  const view = buildObservation(
      g,
      g.pieces.find((p) => p.id === "e2"),
      "patient",
      g.lastTick + 30000,
    ),
    serialized = JSON.stringify(view);
  assert.ok(serialized.includes("OWN_STATUS"));
  assert.ok(!serialized.includes("DO_NOT_SHARE"));
  assert.ok(!serialized.includes(config.apiKey));
  assert.equal(view.turn_elapsed_seconds, 30);
  assert.equal(view.your_team_seconds_remaining, 270);
  assert.ok(view.own_legal_moves.every((m) => m.id.startsWith("e2")));
  assert.ok(
    view.publicly_possible_team_moves.some((m) => m.id.startsWith("d2")),
  );
  const state = JSON.stringify(snapshot(g));
  assert.ok(!state.includes("OWN_STATUS"));
  assert.ok(!state.includes("DO_NOT_SHARE"));
  assert.ok(!state.includes(config.apiKey));
});
test("decision validation permits waiting and rejects teammate moves, missing moves and invalid delays", () => {
  const { g } = fixture(),
    view = buildObservation(
      g,
      g.pieces.find((p) => p.id === "e2"),
      "patient",
    );
  assert.equal(validateDecision(wait("e2e4"), view).action, "wait");
  assert.equal(validateDecision(act("e2e4"), view).move, "e2e4");
  assert.throws(() => validateDecision(act("d2d4"), view), /unavailable/);
  assert.throws(() => validateDecision(act(null), view), /select/);
  assert.throws(() => validateDecision(wait(null, 0), view), /invalid/);
  assert.throws(
    () => validateDecision({ ...wait(), commentary: "x".repeat(161) }, view),
    /invalid/,
  );
});
test("a piece can wait through 30 seconds and then independently settle for its own move", async () => {
  const { g, clock } = fixture(),
    seen = [];
  const agents = controller(g, clock, async (view, { onRequest }) => {
    onRequest();
    seen.push(view);
    return {
      decision: view.turn_elapsed_seconds < 30 ? wait("e2e4") : act("e2e4"),
      tokens: 25,
    };
  });
  agents.sync(g);
  await clock.advance(30300);
  assert.equal(seen.length, 4);
  assert.deepEqual(
    seen.map((x) => Math.floor(x.turn_elapsed_seconds)),
    [0, 10, 20, 30],
  );
  assert.equal(seen[3].your_previous_decisions.length, 3);
  assert.ok(seen[3].your_team_seconds_remaining < 270);
  assert.equal(g.history.length, 1);
  assert.equal(g.history[0].san, "e4");
  assert.equal(g.history[0].waitMs, 30300);
  assert.equal(g.ai.requests, 4);
  assert.equal(g.ai.tokens, 100);
  agents.close();
});
test("a blocked piece waits without spending an API call", async () => {
  const { g, clock } = fixture(["d1"]);
  let calls = 0;
  const agents = controller(g, clock, async (view, { onRequest }) => {
    onRequest();
    calls++;
    assert.equal(view.own_legal_moves.length, 0);
    return { decision: wait() };
  });
  agents.sync(g);
  await clock.advance(50300);
  assert.equal(calls, 0);
  assert.equal(g.plans[0].status, "blocked");
  assert.equal(clock.tasks.size, 0);
  assert.equal(g.history.length, 0);
  agents.close();
});
test("human moves abort pending piece requests and stale model responses cannot intercept", async () => {
  const { g, clock } = fixture();
  let finish, signal;
  const agents = controller(g, clock, (_view, options) => {
    options.onRequest();
    signal = options.signal;
    return new Promise((resolve) => (finish = resolve));
  });
  agents.sync(g);
  await clock.advance(300);
  move(g, "human-d2", "d2", "d4", "q", g.version, clock.now());
  agents.sync(g);
  assert.equal(signal.aborted, true);
  finish({ decision: act("e2e4"), tokens: 1 });
  await flush();
  assert.equal(g.history.length, 1);
  assert.equal(g.history[0].san, "d4");
  assert.equal(g.chess.get("e2").type, "p");
  agents.close();
});
test("independent simultaneous model submissions still produce only one move", async () => {
  const { g, clock } = fixture(["d2", "e2"]),
    pending = [];
  const agents = controller(g, clock, (view, { onRequest, signal }) => {
    onRequest();
    return new Promise((resolve) => pending.push({ view, resolve, signal }));
  });
  agents.sync(g);
  await clock.advance(300);
  assert.equal(pending.length, 2);
  pending[0].resolve({ decision: act(pending[0].view.own_legal_moves[0].id) });
  await flush();
  assert.equal(g.history.length, 0);
  await clock.advance(5000);
  pending[1].resolve({ decision: act(pending[1].view.own_legal_moves[0].id) });
  await flush();
  assert.equal(g.history.length, 1);
  assert.equal(pending[1].signal.aborted, true);
  agents.close();
});
test("API errors retry with the shared clock running and never choose a fallback move", async () => {
  const { g, clock } = fixture();
  let calls = 0;
  const agents = controller(g, clock, async (_view, { onRequest }) => {
    onRequest();
    calls++;
    throw { status: 429 };
  });
  agents.sync(g);
  await clock.advance(5300);
  assert.equal(calls, 2);
  assert.equal(g.history.length, 0);
  assert.ok(g.clocks.w < 300000);
  assert.match(g.ai.error, /rate limited/);
  assert.equal(g.plans[0].status, "error");
  agents.close();
});
test("authentication failures stop all model agents without a heuristic substitute", async () => {
  const { g, clock } = fixture(["d2", "e2"]);
  const agents = controller(g, clock, async (_view, { onRequest }) => {
    onRequest();
    throw { status: 401 };
  });
  agents.sync(g);
  await clock.advance(300);
  assert.equal(g.ai.blocked, true);
  assert.equal(g.history.length, 0);
  assert.equal(clock.tasks.size, 0);
  assert.match(g.ai.error, /API key/);
  agents.close();
});
test("the per-match request budget caps repeated waiting without secretly moving a piece", async () => {
  const { g, clock } = fixture(["e2"], { maxRequests: 1 });
  let calls = 0;
  const agents = controller(g, clock, async (_view, { onRequest }) => {
    onRequest();
    calls++;
    return { decision: wait("e2e4", 2) };
  });
  agents.sync(g);
  await clock.advance(2300);
  assert.equal(calls, 1);
  assert.equal(g.ai.requests, 1);
  assert.equal(g.ai.blocked, true);
  assert.match(g.ai.error, /request limit/);
  assert.equal(g.history.length, 0);
  agents.close();
});
test("clock expiry cancels deliberation rather than granting extra API time", async () => {
  const { g, clock } = fixture();
  let finish;
  const agents = controller(g, clock, (_view, { onRequest }) => {
    onRequest();
    return new Promise((resolve) => (finish = resolve));
  });
  agents.sync(g);
  await clock.advance(300);
  tick(g, g.lastTick + 300001);
  agents.sync(g);
  finish({ decision: act("e2e4") });
  await flush();
  assert.equal(g.status, "finished");
  assert.equal(g.result.reason, "Time ran out");
  assert.equal(g.history.length, 0);
  agents.close();
});
test("the global queue limits concurrent calls and removes cancelled queued work", async () => {
  const queue = new DecisionQueue(1),
    a = new AbortController(),
    b = new AbortController();
  let finish,
    secondRan = false;
  const first = queue.run(
    () => new Promise((resolve) => (finish = resolve)),
    a.signal,
  );
  await flush();
  const second = queue.run(() => {
    secondRan = true;
  }, b.signal);
  b.abort();
  await assert.rejects(second, /Cancelled/);
  finish("done");
  assert.equal(await first, "done");
  await flush();
  assert.equal(secondRan, false);
  assert.equal(queue.running, 0);
  assert.equal(queue.waiting.length, 0);
});
test("default OpenAI games require a key; explicitly selected demo and all-human matches do not", () => {
  const g = createGame("ROOM", "host");
  assert.equal(g.ai.mode, "openai");
  assert.throws(() => start(g, "host", 300), /API key/);
  g.ai.mode = "demo";
  start(g, "host", 300);
  assert.equal(g.status, "playing");
  const h = createGame("HUMAN", "host");
  for (const p of h.pieces) p.owner = "human-" + p.id;
  start(h, "host", 300);
  assert.equal(h.status, "playing");
  const safe = publicAIConfig(config);
  assert.equal(safe.ready, true);
  assert.ok(!JSON.stringify(safe).includes(config.apiKey));
});
test("Responses API uses isolated structured requests and handles real SDK response parsing", async () => {
  const requests = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    requests.push(JSON.parse(body));
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({
        id: "resp_test",
        object: "response",
        status: "completed",
        model: config.model,
        output: [
          {
            id: "msg_test",
            type: "message",
            role: "assistant",
            status: "completed",
            content: [
              {
                type: "output_text",
                text: JSON.stringify(wait("e2e4", 10)),
                annotations: [],
              },
            ],
          },
        ],
        usage: { input_tokens: 100, output_tokens: 20, total_tokens: 120 },
      }),
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const client = new OpenAI({
      apiKey: "fake-test-key",
      baseURL: `http://127.0.0.1:${server.address().port}`,
      maxRetries: 0,
    });
    const decide = createPieceDecider(config, client),
      { g } = fixture(),
      view = buildObservation(
        g,
        g.pieces.find((p) => p.id === "e2"),
        "patient",
      );
    const result = await decide(view, { signal: new AbortController().signal });
    assert.equal(result.decision.action, "wait");
    assert.equal(result.tokens, 120);
    assert.equal(requests[0].store, false);
    assert.equal(requests[0].model, config.model);
    assert.equal(requests[0].text.format.type, "json_schema");
    assert.equal(requests[0].text.format.strict, true);
    assert.deepEqual(requests[0].text.format.schema.properties.move.enum, [
      null,
      "e2e3",
      "e2e4",
    ]);
    assert.ok(!("previous_response_id" in requests[0]));
    assert.ok(!("conversation" in requests[0]));
    assert.ok(!("tools" in requests[0]));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
test("refusals and incomplete API responses never become moves", async () => {
  const { g } = fixture(),
    view = buildObservation(
      g,
      g.pieces.find((p) => p.id === "e2"),
      "patient",
    );
  for (const response of [
    { status: "incomplete", output_text: '{"action":"move"' },
    { status: "completed", output_text: "" },
  ]) {
    const decide = createPieceDecider(config, {
      responses: { create: async () => response },
    });
    await assert.rejects(() => decide(view), PieceDecisionError);
  }
});

test("the mating rook wins after the delay even if its model waits and its teammate tries to move", async () => {
  const { g, clock } = fixture();
  g.chess = new Chess("6k1/R7/8/8/8/8/8/1R4K1 w - - 0 1");
  g.pieces = g.chess.board().flat().filter(Boolean).map(p => ({
    ...p, id: p.square, owner: null,
  }));
  const agents = controller(g, clock, async observation => ({
    decision: observation.your_piece.square === "a7" ? act("a7a6") : wait(),
  }));
  agents.sync(g);
  await clock.advance(4999);
  assert.equal(g.history.length, 0);
  await clock.advance(1);
  assert.equal(g.history[0].san, "Rb8#");
  assert.equal(g.status, "finished");
  agents.close();
});

test("Stockfish bots wait for a human option and search only their own moves", async () => {
  const { g, clock } = fixture(["a2"], { mode: "demo" });
  g.engineInfo = {
    version: g.version,
    suggestions: [
      { from: "e2", to: "e4" },
      { from: "d2", to: "d4" },
      { from: "g1", to: "f3" },
    ],
  };
  const agents = controller(g, clock, () => assert.fail("Unexpected model call"), {
    analyzeBots: async (fen, current, moves) => {
      assert.equal(fen, g.chess.fen());
      assert.deepEqual(moves.sort(), ["a2a3", "a2a4"]);
      return { suggestions: [{ from: "a2", to: "a4" }] };
    },
  });
  agents.sync(g);
  await clock.advance(9999);
  assert.equal(g.history.length, 0);
  await clock.advance(1);
  assert.equal(g.history[0].san, "a4");
  assert.equal(g.ai.requests, 0);
  agents.close();
});

test("Stockfish bots take immediate mates after the five-second delay", async () => {
  for (const [fen, mate] of [
    ["6k1/R7/8/8/8/8/8/1R4K1 w - - 0 1", "Rb8#"],
    ["6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "Ra8#"],
  ]) {
    const { g, clock } = fixture([], { mode: "demo" });
    g.chess = new Chess(fen);
    g.pieces = g.chess.board().flat().filter(Boolean).map(p => ({
      ...p, id: p.square, owner: null,
    }));
    const agents = controller(g, clock, () => assert.fail("Unexpected model call"));
    agents.sync(g);
    await clock.advance(4999);
    assert.equal(g.history.length, 0);
    await clock.advance(1);
    assert.equal(g.history[0].san, mate);
    assert.equal(g.result.reason, "Checkmate");
    agents.close();
  }
});
