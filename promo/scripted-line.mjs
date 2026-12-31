import { Chess } from "chess.js";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const require=createRequire(import.meta.url);
const engine=spawn(process.execPath,[require.resolve("stockfish/bin/stockfish-19-lite-single.js")]);
const lines=createInterface({input:engine.stdout});
let listener=()=>{};
lines.on("line",line=>listener(line));
const send=s=>engine.stdin.write(s+"\n");
const until=prefix=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error("Engine timeout")),10000);
 listener=line=>{if(line.startsWith(prefix)){clearTimeout(timer);listener=()=>{};resolve(line)}};
});
send("uci");await until("uciok");send("isready");await until("readyok");
const b=new Chess(), out=[];
function play(san){
 const before=b.fen(),m=b.move(san);
 out.push({san:m.san,from:m.from,to:m.to,color:m.color,piece:m.piece,before,after:b.fen()});
}
for(const s of ["e4","e5","Nf3","Qf6","Nc3","Qg6","d4","Qg4","Be2","Qxg2","Rg1","Qh3","Bg5","Qh5"])play(s);
for(let i=0;i<100&&!b.isGameOver();i++){
 send("position fen "+b.fen());send("go movetime 300");
 const l=await until("bestmove ");let u=l.split(" ")[1];if(!u||u==="(none)")break;
 play({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||"q"});
}
send("quit");engine.kill();
console.log("Moves",out.length,"mate",b.isCheckmate(),"turn",b.turn(), "line",out.map(m=>m.san).join(" "));
writeFileSync("promo/scripted-moves.json",JSON.stringify(out,null,2));
