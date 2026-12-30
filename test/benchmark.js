import "dotenv/config";
import fs from "node:fs";
import { createGame } from "../server/game.js";
import { readAIConfig } from "../server/ai-config.js";
import { buildObservation, createPieceDecider } from "../server/piece-model.js";
const puzzles = JSON.parse(
  fs.readFileSync(new URL("tactics.json", import.meta.url)),
);
const models = [
  ["gpt-6-luna", "none", 0.1, 0.5],
  ["gpt-6-luna", "low", 0.1, 0.5],
  ["gpt-4o-mini", "none", 0.15, 0.6],
  ["gpt-5.4-nano", "low", 0.2, 1.25],
];
function fit(rows) {
  let lo = -1000,
    hi = 4000;
  for (let i = 0; i < 30; i++) {
    let mid = (lo + hi) / 2;
    if (
      rows.reduce(
        (a, r) =>
          a + Number(r.solved) - 1 / (1 + 10 ** ((r.rating - mid) / 400)),
        0,
      ) > 0
    )
      lo = mid;
    else hi = mid;
  }
  return Math.round(lo);
}
const output = [];
for (const [model, effort, input, outputRate] of models) {
  let calls = 0,
    cost = 0,
    errors = 0,
    waits = 0,
    ms = 0;
  const decide = createPieceDecider({
    ...readAIConfig(),
    apiKey: process.env.OPENAI_API_KEY,
    model,
    effort,
  });
  const rows = [];
  async function solve({ fen, moves, id, rating }) {
    const game = createGame("test", "host");
    game.chess.load(fen);
    const answers = [];
    for (let i = 0; i < 4; i += 2) {
      game.chess.move(moves[i]);
      const square = moves[i + 1].slice(0, 2);
      const piece = { ...game.chess.get(square), square, id: square };
      const view = buildObservation(
        game,
        piece,
        "Assertive and practical. Take responsibility when time is scarce.",
        game.turnStarted + 30000,
      );
      const t = Date.now();
      calls++;
      try {
        const { decision, usage } = await decide(view);
        ms += Date.now() - t;
        cost +=
          (usage.input_tokens * input + usage.output_tokens * outputRate) / 1e6;
        if (decision.action === "wait") waits++;
        answers.push(decision.action === "move" ? decision.move : "wait");
        if (answers.at(-1) !== moves[i + 1]) {
          const alt = answers.at(-1);
          if (
            alt === "wait" ||
            !game.chess.move(alt) ||
            !game.chess.isCheckmate()
          )
            break;
        } else game.chess.move(moves[i + 1]);
        if (i === 2) {
          rows.push({ id, rating, answers, solved: true });
          return;
        }
      } catch (e) {
        errors++;
        console.log(model, e.code);
        return;
      }
    }
    rows.push({ id, rating, answers, solved: false });
  }
  for (let i = 0; i < puzzles.length && errors < 3; i += 4)
    await Promise.allSettled(puzzles.slice(i, i + 4).map(solve));
  const solved = rows.filter((r) => r.solved).length;
  const result = {
    model,
    effort,
    solved,
    total: rows.length,
    puzzleEstimate: solved && solved < rows.length ? fit(rows) : null,
    calls,
    errors,
    waits,
    cost,
    avgMs: Math.round(ms / (calls - errors)),
  };
  console.log(result);
  output.push({ ...result, rows });
  fs.writeFileSync("benchmark-results.json", JSON.stringify(output, null, 2));
}
