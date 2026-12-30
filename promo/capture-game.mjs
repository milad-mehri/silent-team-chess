import { io } from "socket.io-client";
import { writeFileSync } from "node:fs";
const socket = io(process.env.GAME_URL || "http://localhost:3000", { forceNew: true });
let last = -1, started = false;
const frames = [];
const save = () => writeFileSync("promo/broadcast-game.json", JSON.stringify(frames, null, 2));
const deadline = setTimeout(() => { save(); console.log("Capture deadline", frames.length); socket.disconnect(); process.exit(0); }, 240000);
socket.on("connect", () => socket.emit("join", {playerId:"broadcast-capture-2026"}, r => {
  if (r.error) throw Error(r.error);
  socket.emit("start", {duration:600}, a => { if(a.error) throw Error(a.error); started=true; });
}));
socket.on("state", s => {
  if (!s.analysis || s.status === "lobby") return;
  const frame = {version:s.version, turn:s.turn, clocks:s.clocks, turnStarted:s.turnStarted, serverNow:s.serverNow, pieces:s.pieces, history:s.history, plans:s.analysis.plans, suggestions:s.analysis.suggestions, engine:s.analysis.engine, result:s.result, status:s.status, ai:s.ai.model};
  const prev = frames.at(-1);
  if (!prev || prev.version !== frame.version || JSON.stringify(prev.plans) !== JSON.stringify(frame.plans)) {
    frames.push(frame); save();
  }
  if (s.history.length !== last) { last=s.history.length; console.log("Ply",last,s.history.at(-1)?.san, "requests",s.ai.requests); }
  if (s.ai.blocked || s.status === "finished" || s.history.length >= 16) {
    console.log("Capture complete",s.ai.error || s.result || "16 ply excerpt"); save(); clearTimeout(deadline); socket.disconnect(); process.exit(0);
  }
});
socket.on("connect_error", e => console.error(e.message));
