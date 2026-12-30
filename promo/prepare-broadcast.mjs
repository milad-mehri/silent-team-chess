import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { Chess } from "chess.js";
const frames = JSON.parse(fs.existsSync("promo/broadcast-game.json") ? fs.readFileSync("promo/broadcast-game.json") : gunzipSync(fs.readFileSync("promo/broadcast-game.json.gz")));
const board = new Chess(), moves = [];
for (let v = 1; v <= 16; v++) {
  const next = frames.find(f => f.version === v + 1);
  if (!next) break;
  const h = next.history.at(-1);
  const plans = frames.filter(f => f.version === v).flatMap(f => f.plans).filter(p => p.pieceId === h.pieceId);
  const final = plans.findLast(p => p.san === h.san && ["moving","waiting"].includes(p.status));
  const waits = [...new Set(plans.filter(p => p.status === "waiting").map(p => p.commentary))];
  const before = board.fen();
  board.move({from:h.from,to:h.to,promotion:"q"});
  moves.push({san:h.san,from:h.from,to:h.to,color:h.color,piece:h.piece,pieceId:h.pieceId,waitMs:h.waitMs,commentary:final?.commentary || "",earlier:waits.find(s=>s!==final?.commentary)||"",before,after:board.fen()});
}
fs.writeFileSync("promo/broadcast-moves.json", JSON.stringify(moves,null,2));
console.log(moves.length,"recorded plies");
