import { Chess } from "chess.js";
import { createGame } from "../server/game.js";
import { readAIConfig } from "../server/ai-config.js";
import {
  buildObservation,
  createPieceDecider,
  moveId,
  PIECE_INSTRUCTIONS,
  MATE_INSTRUCTIONS,
} from "../server/piece-model.js";

const positions = [
  "6k1/5ppp/8/8/8/8/8/R5K1 w",
  "1k6/ppp5/8/8/8/8/8/5RK1 w",
  "4k3/3ppp2/8/8/8/8/8/1R4K1 w",
  "6k1/5ppp/8/8/8/8/8/3Q2K1 w",
  "r5k1/8/8/8/8/8/5PPP/6K1 b",
  "5rk1/8/8/8/8/8/PPP5/1K6 b",
  "6k1/R7/8/8/8/8/8/1R4K1 w",
  "1k6/7R/8/8/8/8/8/3R2K1 w",
  "4k3/7R/8/8/8/8/8/1R4K1 w",
  "8/8/8/8/8/r7/6K1 b",
  "8/8/8/8/8/7r/1K6 b",
  "8/8/8/8/8/7r/5K2 b",
];
const cases = positions.map((position, i) => {
  const game = createGame("test", "host");
  const chess = new Chess((i >= 9 ? "2kr4/" : "") + position + " - - 0 1");
  game.chess = chess;
  game.lastTick = game.turnStarted = 0;
  const moves = chess.moves({ verbose: true });
  const mate = moves.find((m) => m.san.endsWith("#"));
  if (!mate || chess.isCheck()) throw Error(position);
  const other = moves.find((m) => m.from !== mate.from && !m.san.endsWith("#"));
  const observe = (m) =>
    buildObservation(
      game,
      { ...m, square: m.from, id: m.from },
      "balanced",
      5000,
    );
  return { mate: moveId(mate), own: observe(mate), other: observe(other) };
});
const config = { ...readAIConfig(), apiKey: process.env.OPENAI_API_KEY };
if (!config.apiKey)
  throw Error("Pass a benchmark key through the environment.");
for (const [model, effort, instructions] of [
  ["gpt-6-luna", "none", PIECE_INSTRUCTIONS],
  ["gpt-6-luna", "none", MATE_INSTRUCTIONS],
  ["gpt-5.4-mini", "low", MATE_INSTRUCTIONS],
]) {
  const decide = createPieceDecider({ ...config, model, effort, instructions });
  const results = [];
  for (const [i, test] of cases.entries()) {
    const result = { i, mate: test.mate };
    for (const role of ["own", "other"]) {
      try {
        const { decision } = await decide(test[role]);
        result[role] = decision.action === "wait" ? "wait" : decision.move;
      } catch (error) {
        result[role] = error.code;
      }
    }
    results.push(result);
    console.log(
      JSON.stringify({
        model,
        revised: instructions === MATE_INSTRUCTIONS,
        ...result,
      }),
    );
    if (result.own === "openai_403" || result.own === "openai_404") break;
  }
}
