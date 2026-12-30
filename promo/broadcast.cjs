const {createCanvas,loadImage,GlobalFonts}=require("@napi-rs/canvas");
const fs=require("fs"),{spawn}=require("child_process"),{once}=require("events");
const moves=JSON.parse(fs.readFileSync("promo/broadcast-moves.json"));
const W=1600,H=900,cv=createCanvas(W,H),c=cv.getContext("2d"),art={};
const times=[17.5,22,26,31.5,35.5,40,46,48,50,52,55,58,61,64,67,70];
const green="#202832",bg="#171d24",cream="#f4f0e8",mint="#e0b764",gold="#e0b764",muted="#adb5be";
const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>1-(1-clamp(n))**3;
function rect(x,y,w,h,col,r=0){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function txt(s,x,y,size,col=cream,font="Arial",align="left",weight="normal"){c.font=weight+" "+size+"px "+font;c.textAlign=align;c.textBaseline="middle";c.fillStyle=col;c.fillText(s,x,y)}
function wrap(s,x,y,width,size,col,leading){c.font=size+"px Arial";let line="",lines=[];for(const word of s.split(" ")){let next=line?line+" "+word:word;if(c.measureText(next).width>width&&line){lines.push(line);line=word}else line=next}lines.push(line);lines.forEach((l,i)=>txt(l,x,y+i*leading,size,col));}
function xy(s){return [(s.charCodeAt(0)-97)*88, (8-Number(s[1]))*88]}
function piece(code,x,y,size=79){let im=art[code];if(im)c.drawImage(im,x-size/2,y-size/2,size,size)}
function fenPieces(fen){let rows=fen.split(" ")[0].split("/"),out=[];rows.forEach((row,r)=>{let f=0;for(let ch of row){if(/\d/.test(ch))f+=Number(ch);else{out.push({sq:String.fromCharCode(97+f)+(8-r),code:(ch===ch.toUpperCase()?"w":"b")+ch.toLowerCase()});f++}}});return out}
const positions=moves.map(m=>fenPieces(m.before));positions.push(fenPieces(moves.at(-1).after));
function board(t,index){
 const X=72,Y=116,S=88;
 rect(X-6,Y-6,716,716,"#10151a",3);
 let active=moves[index],start=times[index],progress=active?ease((t-start)/0.65):1;
 let moving=active&&t>=start&&t<start+0.65;
 for(let r=0;r<8;r++)for(let f=0;f<8;f++){let sq=String.fromCharCode(97+f)+(8-r),light=(r+f)%2===0;
 rect(X+f*S,Y+r*S,S,S,light?"#eee1c5":"#a87850");
 if(index>0&&!moving&&[moves[index-1].from,moves[index-1].to].includes(sq))rect(X+f*S,Y+r*S,S,S,"#dfb55280");
 if(moving&&[active.from,active.to].includes(sq))rect(X+f*S,Y+r*S,S,S,"#dfb55299");
 if(f===0)txt(String(8-r),X+9,Y+r*S+11,14,light?"#65482f":"#f1e2c6","Arial","left","bold");
 if(r===7)txt(String.fromCharCode(97+f),X+f*S+77,Y+r*S+78,14,light?"#65482f":"#f1e2c6","Arial","right","bold");
 }
 let pos=positions[index]||positions.at(-1);
 for(const p of pos){if(moving&&(p.sq===active.from||p.sq===active.to))continue;let [a,b]=xy(p.sq);piece(p.code,X+a+44,Y+b+44)}
 if(moving){let [a,b]=xy(active.from),[d,e]=xy(active.to);piece((active.color==="w"?"w":"b")+active.piece,X+44+a+(d-a)*progress,Y+44+b+(e-b)*progress)}
}
function frame(t){
 let index=times.filter(s=>s+0.65<=t).length;
 let active=moves[index],last=moves[index-1];
 rect(0,0,W,H,bg); rect(0,0,W,8,gold);
 // Subtle broadcast grid.
 
 rect(72,32,5,38,gold);
 txt("SILENT TEAM CHESS",91,53,25,cream,"Arial","left","bold");
 txt("MATCH REVIEW  /  AI vs AI",1525,53,20,muted,"Arial","right","bold");
 rect(72,83,1456,2,"#414a54");
 board(t,index);
 const x=835;
 if(t>=72){
  txt("REVIEW  /  END OF EXCERPT",x,174,22,mint,"Arial","left","bold");
  txt("The exchange",x,256,54,cream,"Georgia");
  txt("on e seven.",x,323,58,cream,"Georgia");
  rect(x,392,110,5,gold);
  wrap("White's advanced pawn is captured by the knight.",x,448,620,32,muted,42);
  txt("16 PLIES  •  GAME CONTINUES",x,640,21,gold,"Arial","left","bold");
 }else if(t<15){
  let a=ease(t/1.2);c.save();c.globalAlpha=a;c.translate((1-a)*38,0);
  txt("THE MATCH ARCHIVE  /  01",x,174,22,mint,"Arial","left","bold");
  txt("Welcome to",x,256,59,cream,"Georgia");
  txt("the match.",x,330,69,cream,"Georgia");
  rect(x,392,110,5,gold);
  wrap("A recorded AI game, reviewed move by move.",x,448,620,32,muted,42);
  txt("16 PLIES  •  OPENING EXCERPT",x,640,21,gold,"Arial","left","bold");
  c.restore();
 }else{
  const focus=active||last;
  let chapter=t<30?"01  /  THE OPENING":t<45?"02  /  THE SACRIFICE":t<60?"03  /  THE CENTER":"04  /  THE EXCHANGE";
  txt(chapter,x,145,22,mint,"Arial","left","bold");
  txt(last?"After "+last.san:"Before the first move",x,207,48,cream,"Georgia");
  rect(x,248,680,2,"#414a54");
  if(focus){
   const color=focus.color==="w"?"WHITE":"BLACK";
   const name={p:"Pawn",n:"Knight",b:"Bishop",r:"Rook",q:"Queen",k:"King"}[focus.piece];
   rect(x,278,680,350,"#222a33",2); rect(x,278,4,350,gold);
   txt(color+"  /  "+name.toUpperCase()+"  /  "+focus.from.toUpperCase(),x+24,315,20,gold,"Arial","left","bold");
   let comment=focus.commentary||"The piece committed to its move.";
   wrap("“"+comment+"”",x+24,369,625,30,cream,39);
   txt("Recorded AI status",x+24,595,17,muted);
   rect(x,650,680,72,"#222a33",2);
   txt("Team wait",x+22,686,22,muted);
   txt((focus.waitMs/1000).toFixed(1)+"s",x+654,686,29,gold,"Arial","right","bold");
   if(focus.earlier&&t<22){txt("Earlier: "+focus.earlier.slice(0,48)+"…",x,759,19,muted)}
   else txt("Next move  /  "+focus.san,x,759,21,muted);
  }
 }
 rect(72,850,1456,3,"#414a54");
 rect(72,850,1456*clamp(t/75),3,mint);
 txt("RECORDED GAME  •  OPENING EXCERPT",72,876,15,muted,"Arial","left","bold");
 txt(last?last.san+"  /  "+index+" OF 16 PLIES":"PRE-MATCH",1525,876,15,muted,"Arial","right","bold");
}
(async()=>{
 for(const color of ["w","b"])for(const type of "prnbqk")art[color+type]=await loadImage("promo/"+color+type+".svg");
 const ff=spawn("ffmpeg",["-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgba","-s",W+"x"+H,"-r","20","-i","-","-c:v","libx264","-threads","4","-preset","veryfast","-crf","19","-pix_fmt","yuv420p","/tmp/chessfilm/broadcast-silent.mp4"],{stdio:["pipe","inherit","inherit"]});
 for(let i=0;i<1500;i++){frame(i/20);if(!ff.stdin.write(Buffer.from(cv.data())))await once(ff.stdin,"drain")}
 ff.stdin.end();await once(ff,"exit");
})();
