import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
const require = createRequire(import.meta.url);
// Stockfish runs as a separate UCI process. No engine data is sent to players.
export class SpectatorEngine {
  constructor() {
    this.queue = [];
    this.active = null;
    this.ready = false;
    this.closed = false;
    this.child = spawn(
      process.execPath,
      [require.resolve("stockfish/bin/stockfish-19-lite-single.js")],
      { stdio: ["pipe", "pipe", "pipe"] },
    );
    this.child.on("error", () => this.fail());
    this.child.on("exit", () => this.fail());
    this.child.stdin.on("error", () => this.fail());
    this.child.stderr.on("data", () => {});
    createInterface({ input: this.child.stdout }).on("line", (line) =>
      this.onLine(line),
    );
    this.send("uci");
    this.send("setoption name Hash value 32");
    this.send("setoption name MultiPV value 3");
    this.send("isready");
  }
  send(command) {
    if (!this.closed) this.child.stdin.write(command + "\n");
  }
  fail() {
    this.closed = true;
    this.ready = false;
    if (this.active) {
      clearTimeout(this.active.timer);
      this.active.resolve(null);
      this.active = null;
    }
    for (const job of this.queue) job.resolve(null);
    this.queue = [];
  }
  onLine(line) {
    if (line === "readyok") {
      this.ready = true;
      this.next();
      return;
    }
    if (!this.active) return;
    const match = line.match(
      /info depth (\d+).*?multipv (\d+).*?score (cp|mate) (-?\d+).*? pv (.+)/,
    );
    if (match)
      this.active.lines.set(Number(match[2]), {
        depth: Number(match[1]),
        kind: match[3],
        value: Number(match[4]),
        pv: match[5].split(" "),
      });
    if (line.startsWith("bestmove ")) {
      const job = this.active;
      clearTimeout(job.timer);
      this.active = null;
      const board = new Chess(job.fen),
        suggestions = [...job.lines.entries()]
          .sort((a, b) => a[0] - b[0])
          .flatMap(([, info]) => {
            const uci = info.pv[0];
            try {
              const m = board.move({
                from: uci.slice(0, 2),
                to: uci.slice(2, 4),
                promotion: uci[4],
              });
              board.undo();
              return [
                {
                  from: m.from,
                  to: m.to,
                  san: m.san,
                  promotion: m.promotion,
                  depth: info.depth,
                  score: info.kind === "cp" ? info.value / 100 : null,
                  mate: info.kind === "mate" ? info.value : null,
                },
              ];
            } catch {
              return [];
            }
          });
      job.resolve({
        suggestions,
        score: job.lines.get(1)?.kind === "cp" ? job.lines.get(1).value : null,
      });
      this.next();
    }
  }
  analyze(fen, isCurrent = () => true, searchMoves = []) {
    if (this.closed) return Promise.resolve(null);
    return new Promise((resolve) => {
      this.queue.push({
        fen,
        resolve,
        isCurrent,
        searchMoves,
        lines: new Map(),
      });
      this.next();
    });
  }
  next() {
    if (!this.ready || this.active || this.closed) return;
    let job;
    while ((job = this.queue.shift())) {
      if (job.isCurrent()) break;
      job.resolve(null);
      job = null;
    }
    if (!job) return;
    this.active = job;
    job.timer = setTimeout(() => {
      this.send("stop");
    }, 4000);
    this.send("position fen " + job.fen);
    const restriction = job.searchMoves.length
      ? " searchmoves " + job.searchMoves.join(" ")
      : "";
    this.send("go movetime 500" + restriction);
  }
  close() {
    this.send("quit");
    this.child.kill();
    this.fail();
  }
}
