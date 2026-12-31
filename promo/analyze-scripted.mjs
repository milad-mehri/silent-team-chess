import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync} from "node:fs";
const require=createRequire(import.meta.url),moves=JSON.parse(readFileSync("promo/scripted-moves.json"));
const sf=spawn(process.execPath,[require.resolve("stockfish/bin/stockfish-19-lite-single.js")]);
const rl=createInterface({input:sf.stdout});let listener=()=>{};
rl.on("line",line=>listener(line));
const send=s=>sf.stdin.write(s+"\n");
function until(prefix){return new Promise((resolve,reject)=>{let t=setTimeout(()=>reject(Error("Engine timeout")),30000);listener=l=>{if(l.startsWith(prefix)){clearTimeout(t);listener=()=>{};resolve(l)}}})}
send("uci");await until("uciok");send("setoption name Hash value 32");send("isready");await until("readyok");
async function analyze(fen,only){
 let score=null,depth=0;
 let resolveBest;
 const bestPromise=new Promise(resolve=>resolveBest=resolve);
 listener=l=>{let m=l.match(/info depth (\d+).*? score (cp|mate) (-?\d+)/);if(m){depth=+m[1];score=m[2]==="cp"?+m[3]:(+m[3]>0?10000-100*+m[3]:-10000-100*+m[3])}};
 // until() owns its listener, so use a single dispatcher for the search.
 listener=l=>{let m=l.match(/info depth (\d+).*? score (cp|mate) (-?\d+)/);if(m){depth=+m[1];score=m[2]==="cp"?+m[3]:(+m[3]>0?10000-100*+m[3]:-10000-100*+m[3])}if(l.startsWith("bestmove ")){listener=()=>{};resolveBest(l.split(" ")[1])}};
 send("position fen "+fen);send("go depth 15"+(only?" searchmoves "+only:""));
 const best=await bestPromise;
 return {score,depth,best};
}
let results=[];
for(let i=0;i<moves.length;i++){
 const m=moves[i],uci=m.from+m.to+(m.san.includes("=")?m.piece:"");
 const best=await analyze(m.before);
 let played=best.best===uci?best:await analyze(m.before,uci);
 const loss=Math.max(0,(best.score??0)-(played.score??0));
 const quality=best.best===uci?"Best":loss>=250?"Blunder":loss>=100?"Mistake":loss>=50?"Inaccuracy":"Good";
 results.push({quality,loss,best:best.best,depth:Math.min(best.depth,played.depth)});
 writeFileSync("promo/scripted-analysis.json",JSON.stringify(results,null,2));
 console.log(i+1,m.san,quality,loss);
}
send("quit");sf.kill();
