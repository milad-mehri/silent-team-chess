import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Chess } from "chess.js";
import GameReview from "../src/GameReview";
import "@fontsource-variable/fraunces/index.css";
import "@fontsource-variable/dm-sans/index.css";
import "../src/style.css";
import "../src/club.css";
import "./spectator-demo.css";
import moves from "./scripted-moves.json";
import times from "./scripted-timing.json";
import ratings from "./scripted-analysis.json";

const labels={p:"Pawn",n:"Knight",b:"Bishop",r:"Rook",q:"Queen",k:"King"};
const chess=new Chess();
const initial=chess.board().flat().filter(Boolean).map(p=>({...p,id:p.square,owner:null}));
let pieces=structuredClone(initial), frames=[], history=[];
const lines=[
 "I’ll claim the center.", "I’ll answer in the center.", "Time to develop.", "I can pressure the center from here.",
 "I’ll develop my knight.", "I can keep the queen active.", "I’ll challenge the center.", "I see an opening on the kingside.",
 "I’ll develop the bishop.", "I can take the pawn on g2.", "I’ll attack the queen with my rook.", "I’ll keep the queen active on h3.",
 "I’ll develop the bishop to g5.", "I’ll return to h5.", "I’ll reposition the knight.", "I’ll challenge the bishop on g5.",
 "I waited ten seconds. The queen is still on h5. I’ll take it.", "I can capture the other bishop.", "I’ll give check on f7.", "I have to take the bishop.",
 "I’ll bring the knight back into play.", "I’ll develop the knight.", "I can capture on g5 with check.", "I’ll step back.",
 "I’m aiming for c7.", "I can take the pawn on d4.", "I’ll check on c7 and attack the rook.", "I’ll move the king.",
 "The rook on a8 is available.", "I’ll bring the rook into play."
];
for(let i=0;i<moves.length;i++){
 const m=moves[i],p=pieces.find(x=>x.square===m.from);
 const commentary=lines[i]||(`I’ll play ${m.san}.`);
 const plans=[{pieceId:p.id,from:m.from,to:m.to,san:m.san,status:"moving",commentary}];
 const captured=pieces.find(x=>x.square===m.to);
 if(captured)captured.square=null;
 p.square=m.to;p.type=m.piece;
 history.push({id:"move-"+i,...m,quality:ratings[i].quality,pieceId:p.id,name:`AI ${labels[m.piece]}`,controller:"ai",waitMs:(times[i]-(times[i-1]??11))*1000,captured:captured?.type||null});
 frames.push({plans,pieces:structuredClone(pieces)});
}
const game={pieces:initial,history,analysis:{frames}};
const highlights = {
  5: "The queen leaves early",
  9: "The queen takes g2",
  10: "The rook attacks the queen",
  16: "The bishop wins the queen",
  18: "Check on f7",
  26: "The knight checks on c7",
  54: "Checkmate"
};
function clockFor(color,index,elapsed) {
  const side = color === "White" ? 0 : 1;
  const spent = history.slice(0,index).reduce((total, move, i) =>
    total + (i%2 === side ? move.waitMs/1000 : 0), 0);
  const seconds = 300 - spent - (index%2 === side ? elapsed : 0);
  return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
}
function Stage(){
 const [index,setIndex]=useState(0);
 const [elapsed,setElapsed]=useState(0);
 useEffect(()=>{window.setPosition=([n,e])=>{setIndex(n);setElapsed(e)};return()=>delete window.setPosition},[]);
 const last=index?history[index-1]:null;
 const rating=index?ratings[index-1]:null;
 const move=last ? `${Math.ceil(index/2)}${index%2?".":"..."} ${last.san}` : "";
 return <div className="broadcast-stage" data-position={index} data-elapsed={elapsed}>
  <div className="demo-title">Silent Team Chess</div>
  <div className="demo-rule">Each piece is controlled by a different person.</div>
  <div className="demo-clock black"><span>Black</span><strong>{clockFor("Black",index,elapsed)}</strong></div>
  <GameReview game={game} appearance={{board:"club",pieces:"club"}} labels={labels} positionIndex={index}/>
  <div className="demo-clock white"><span>White</span><strong>{clockFor("White",index,elapsed)}</strong></div>
  <div className="demo-analysis" key={index}>
   {rating && <><div className="demo-move">{move}</div><div className={"demo-quality "+rating.quality.toLowerCase()}>{rating.quality}</div>
   {highlights[index-1] && <div className="demo-note">{highlights[index-1]}</div>}</>}
   {!rating && <div className="demo-note">First move wins the turn</div>}
  </div>
 </div>
}
createRoot(document.getElementById("root")).render(<Stage/>);
