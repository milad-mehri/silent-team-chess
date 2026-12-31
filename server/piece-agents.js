import { tick } from "./game.js";
import {
  buildObservation,
  createPieceDecider,
  moveId,
  PieceDecisionError,
  providerError,
} from "./piece-model.js";

const STYLES = [
  "Patient and cooperative. Give promising teammates an opportunity, but take responsibility if the team stalls.",
  "Assertive and practical. Willing to act on a decent move, but able to wait for a clearly stronger opportunity.",
  "Cautious and observant. Avoid unnecessary risks and watch the shared clock when deciding to wait.",
  "Opportunistic and energetic. Look for tactical chances without assuming teammates noticed them.",
];
const abortError = () =>
  Object.assign(new Error("Cancelled"), { name: "AbortError" });
export class DecisionQueue {
  constructor(limit) {
    this.limit = limit;
    this.running = 0;
    this.waiting = [];
  }
  run(task, signal) {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(abortError());
        return;
      }
      const job = { task, signal, resolve, reject };
      job.cancel = () => {
        const i = this.waiting.indexOf(job);
        if (i >= 0) {
          this.waiting.splice(i, 1);
          reject(abortError());
        }
      };
      signal.addEventListener("abort", job.cancel, { once: true });
      this.waiting.push(job);
      this.drain();
    });
  }
  drain() {
    while (this.running < this.limit && this.waiting.length) {
      const job = this.waiting.shift();
      job.signal.removeEventListener("abort", job.cancel);
      if (job.signal.aborted) {
        job.reject(abortError());
        continue;
      }
      this.running++;
      Promise.resolve()
        .then(() => {
          if (job.signal.aborted) throw abortError();
          return job.task();
        })
        .then(job.resolve, job.reject)
        .finally(() => {
          this.running--;
          this.drain();
        });
    }
  }
}
export class PieceAgents {
  constructor({
    config,
    decide = createPieceDecider(config),
    onMove,
    analyzeBots,
    onChange = () => {},
    now = Date.now,
    schedule = setTimeout,
    cancel = clearTimeout,
    random = Math.random,
  }) {
    Object.assign(this, {
      config,
      decide,
      onMove,
      analyzeBots,
      onChange,
      now,
      schedule,
      cancel,
      random,
    });
    this.totalRequests = 0;
    this.globalRequestLimit =
      Number(process.env.AI_GLOBAL_REQUEST_LIMIT) || Infinity;
    this.sessions = new Map();
    this.queue = new DecisionQueue(config.concurrency);
  }
  stop(game, clearPlans = true) {
    const session = this.sessions.get(game.id);
    if (session) {
      for (const agent of session.agents.values()) {
        agent.abort.abort();
        this.cancel(agent.timer);
      }
      this.sessions.delete(game.id);
    }
    if (clearPlans) game.plans = [];
  }
  close() {
    for (const session of [...this.sessions.values()]) this.stop(session.game);
  }
  sync(game) {
    if (game.status !== "playing" || game.ai.blocked) {
      this.stop(game, game.status !== "playing");
      return;
    }
    let session = this.sessions.get(game.id);
    if (
      session &&
      (session.version !== game.version ||
        session.mode !== game.ai.mode ||
        session.game !== game)
    ) {
      this.stop(game);
      session = null;
    }
    if (!session) {
      session = {
        game,
        version: game.version,
        mode: game.ai.mode,
        agents: new Map(),
      };
      this.sessions.set(game.id, session);
      game.plans = [];
    }
    const pieces = game.pieces.filter(
      (p) =>
        p.square &&
        p.color === game.chess.turn() &&
        (!p.owner || game.resigned.includes(p.owner)),
    );
    const ids = new Set(pieces.map((p) => p.id));
    for (const [id, agent] of session.agents)
      if (!ids.has(id)) {
        agent.abort.abort();
        this.cancel(agent.timer);
        session.agents.delete(id);
        game.plans = game.plans.filter((p) => p.pieceId !== id);
      }
    if (game.ai.mode === "demo") {
      this.stockfishTurn(session, pieces);
      return;
    }
    // Shuffle invocation order; no permanent piece receives queue priority.
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }
    for (const piece of pieces) {
      if (session.agents.has(piece.id)) continue;
      const agent = {
        pieceId: piece.id,
        abort: new AbortController(),
        timer: null,
        errors: 0,
        decisions: 0,
      };
      session.agents.set(piece.id, agent);
      if (!game.agentStyles.has(piece.id))
        game.agentStyles.set(
          piece.id,
          STYLES[Math.floor(this.random() * STYLES.length)],
        );
      this.plan(game, piece, {
        status: "thinking",
        commentary: "Looking at the board.",
        model: game.ai.model,
        nextCheckAt: null,
      });
      if (!game.chess.moves({ square: piece.square }).length) {
        this.plan(game, piece, {
          status: "blocked",
          commentary: "No legal moves. Waiting for the board to change.",
        });
      } else
        agent.timer = this.schedule(
          () => this.think(session, agent, piece),
          300 + this.random() * 900,
        );
    }
  }
  current(session, agent, piece) {
    const game = session.game;
    return (
      this.sessions.get(game.id) === session &&
      session.agents.get(piece.id) === agent &&
      !agent.abort.signal.aborted &&
      !game.ai.blocked &&
      game.status === "playing" &&
      game.version === session.version &&
      piece.square &&
      piece.color === game.chess.turn() &&
      (!piece.owner || game.resigned.includes(piece.owner))
    );
  }
  plan(game, piece, patch) {
    const prev = game.plans.find((p) => p.pieceId === piece.id) || {
      pieceId: piece.id,
      from: piece.square,
      to: null,
      san: null,
    };
    const next = { ...prev, ...patch };
    game.plans = game.plans.filter((p) => p.pieceId !== piece.id);
    game.plans.push(next);
    this.onChange(game);
  }
  // Scheduling only. Engine suggestions never enter the model observation.
  aiTurnFloor(game) {
    const ranked =
      game.engineInfo?.version === game.version
        ? game.engineInfo.suggestions?.slice(0, 2) || []
        : [];
    const humanOption = ranked.some((m) =>
      game.pieces.some(
        (p) =>
          p.square === m.from &&
          p.color === game.chess.turn() &&
          p.owner &&
          !game.resigned.includes(p.owner),
      ),
    );
    return humanOption ? 10000 : 5000;
  }
  playAfterFloor(session, agent, piece, candidate) {
    const game = session.game;
    if (!this.current(session, agent, piece)) return;
    const remaining = this.aiTurnFloor(game) - (this.now() - game.turnStarted);
    if (remaining > 0) {
      this.plan(game, piece, {
        status: "waiting",
        nextCheckAt: this.now() + remaining,
      });
      agent.timer = this.schedule(
        () => this.playAfterFloor(session, agent, piece, candidate),
        remaining,
      );
    } else this.onMove(game, candidate, session.version);
  }
  engineFailed(game) {
    const session = this.sessions.get(game.id);
    if (!session?.agents.size || session.ranked) return;
    game.ai.error = "Stockfish is unavailable. The clock is still running.";
    game.ai.blocked = true;
    this.stop(game);
    this.onChange(game);
  }
  stockfishTurn(session, pieces) {
    const { game, version } = session;
    const signature = pieces.map((p) => p.id).join(",");
    if (session.botSeats === signature && (session.ranked || session.search))
      return;
    const squares = new Set(pieces.map((p) => p.square));
    const moves = game.chess
      .moves({ verbose: true })
      .filter((m) => squares.has(m.from));
    const eligible = new Map(moves.map((m) => [moveId(m), m]));
    if (session.botSeats !== signature) {
      session.botSeats = signature;
      session.ranked = null;
      session.search = null;
      session.pending = false;
      for (const agent of session.agents.values()) this.cancel(agent.timer);
    }
    const mate = moves.find((m) => m.san.endsWith("#"));
    const info = game.engineInfo?.version === version ? game.engineInfo : null;
    const ranked = mate
      ? [mate]
      : (info?.suggestions || [])
          .map((m) => eligible.get(moveId(m)))
          .filter(Boolean);
    if (!ranked.length && info && moves.length) {
      const current = () =>
        this.sessions.get(game.id) === session &&
        game.status === "playing" &&
        game.version === version &&
        session.botSeats === signature;
      const search = this.analyzeBots(game.chess.fen(), current, [
        ...eligible.keys(),
      ]);
      session.search = search;
      search.then((result) => {
        if (!current()) return;
        const choices = (result?.suggestions || [])
          .map((m) => eligible.get(moveId(m)))
          .filter(Boolean);
        if (!choices.length) return this.engineFailed(game);
        this.scheduleStockfish(session, pieces, moves, choices);
      });
    }
    if (ranked.length || !moves.length)
      this.scheduleStockfish(session, pieces, moves, ranked);
    else if (!session.pending) {
      session.pending = true;
      this.scheduleStockfish(session, pieces, moves, []);
    }
  }
  scheduleStockfish(session, pieces, moves, ranked) {
    const { game } = session;
    session.ranked = ranked.length || !moves.length ? ranked : null;
    const plans = [];
    for (const piece of pieces) {
      let agent = session.agents.get(piece.id);
      if (!agent) {
        agent = { abort: new AbortController(), timer: null };
        session.agents.set(piece.id, agent);
      }
      const index = ranked.findIndex((m) => m.from === piece.square);
      const candidate = ranked[index];
      const blocked = !moves.some((m) => m.from === piece.square);
      const plan = {
        pieceId: piece.id,
        from: piece.square,
        model: "Stockfish",
        status: blocked ? "blocked" : "waiting",
        commentary: blocked
          ? "I have no legal moves."
          : ranked.length
            ? "I’ll leave this turn to a teammate."
            : "Checking the position.",
      };
      if (candidate) {
        const delay = Math.max(
          0,
          game.turnStarted + this.aiTurnFloor(game) + index * 1000 - this.now(),
        );
        plan.to = candidate.to;
        plan.san = candidate.san;
        plan.nextCheckAt = this.now() + delay;
        plan.commentary = candidate.san.endsWith("#")
          ? "I can finish with " + candidate.san
          : "I’m ready to play " + candidate.san + ".";
        agent.timer = this.schedule(
          () => this.playAfterFloor(session, agent, piece, candidate),
          delay,
        );
      }
      plans.push(plan);
    }
    game.plans = plans;
    this.onChange(game);
  }
  async think(session, agent, piece) {
    const game = session.game;
    if (!this.current(session, agent, piece)) return;
    tick(game, this.now());
    if (!this.current(session, agent, piece)) {
      this.sync(game);
      this.onChange(game);
      return;
    }
    this.plan(game, piece, { status: "thinking", nextCheckAt: null });
    try {
      const result = await this.queue.run(async () => {
        if (!this.current(session, agent, piece)) throw abortError();
        tick(game, this.now());
        if (!this.current(session, agent, piece)) throw abortError();
        if (game.ai.requests >= game.ai.requestLimit)
          throw new PieceDecisionError(
            "This match reached its AI request limit. Start a new match or increase the server limit.",
            { fatal: true, code: "request_limit" },
          );
        if (this.totalRequests >= this.globalRequestLimit)
          throw new PieceDecisionError(
            "The server's shared AI request limit has been reached.",
            { fatal: true, code: "global_request_limit" },
          );
        const observation = buildObservation(
          game,
          piece,
          game.agentStyles.get(piece.id),
          this.now(),
        );
        return this.decide(
          observation,
          {
            signal: agent.abort.signal,
            onRequest: () => {
              this.totalRequests++;
              game.ai.requests++;
              this.onChange(game);
            },
          },
          game,
        );
      }, agent.abort.signal);
      if (!this.current(session, agent, piece)) return;
      game.ai.tokens += result.tokens || 0;
      game.ai.error = null;
      agent.errors = 0;
      agent.decisions++;
      const d = result.decision;
      // A legal mate is decisive. Keep the normal move delay and ownership checks.
      const mates = game.chess
        .moves({ verbose: true })
        .filter((m) => m.san.endsWith("#"));
      const ownMate = mates.find((m) => m.from === piece.square);
      if (
        ownMate &&
        (d.action !== "move" || !mates.some((m) => moveId(m) === d.move))
      ) {
        d.action = "move";
        d.move = moveId(ownMate);
        d.commentary = "I have checkmate with " + ownMate.san;
      } else if (!ownMate && mates.length && d.action === "move") {
        d.action = "wait";
        d.move = null;
        d.commentary = "I’ll leave the checkmate to my teammate.";
      }
      const moves = game.chess.moves({ square: piece.square, verbose: true });
      const candidate = d.move ? moves.find((m) => moveId(m) === d.move) : null;
      if (d.move && !candidate)
        throw new PieceDecisionError(
          "The selected move is no longer available.",
        );
      if (d.action === "move" && !candidate)
        throw new PieceDecisionError("The model did not select a legal move.");
      const memory = game.agentMemory.get(piece.id) || [];
      memory.push({
        turn: session.version,
        elapsed_seconds: Math.max(0, (this.now() - game.turnStarted) / 1000),
        action: d.action,
        candidate: d.move,
        commentary: d.commentary,
      });
      game.agentMemory.set(piece.id, memory.slice(-6));
      this.plan(game, piece, {
        status:
          d.action === "move" ? "moving" : moves.length ? "waiting" : "blocked",
        to: candidate?.to || null,
        san: candidate?.san || null,
        commentary: d.commentary,
        decisions: agent.decisions,
        nextCheckAt:
          d.action === "wait" && moves.length
            ? this.now() + d.wait_seconds * 1000
            : null,
      });
      if (d.action === "move") {
        this.playAfterFloor(session, agent, piece, candidate);
        return;
      }
      // If the piece is blocked, only a changed board can give it a legal move.
      if (moves.length)
        agent.timer = this.schedule(
          () => this.think(session, agent, piece),
          d.wait_seconds * 1000,
        );
    } catch (error) {
      if (agent.abort.signal.aborted || !this.current(session, agent, piece))
        return;
      const failure = providerError(error);
      agent.errors++;
      game.ai.error = failure.message;
      const delay = Math.min(30000, 5000 * 2 ** Math.min(agent.errors - 1, 3));
      this.plan(game, piece, {
        status: "error",
        commentary: failure.message,
        to: null,
        san: null,
        nextCheckAt: failure.fatal ? null : this.now() + delay,
      });
      if (failure.fatal) {
        game.ai.blocked = true;
        for (const plan of game.plans) {
          plan.status = "error";
          plan.commentary = failure.message;
          plan.nextCheckAt = null;
        }
        this.stop(game, false);
        this.onChange(game);
      } else
        agent.timer = this.schedule(
          () => this.think(session, agent, piece),
          delay,
        );
    }
  }
}
