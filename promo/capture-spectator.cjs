const {chromium}=require("playwright-core");
const fs=require("fs"),moves=JSON.parse(fs.readFileSync("promo/scripted-moves.json"));
const dir="/tmp/chessfilm/rules";
const times=require("./scripted-timing.json");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 page.on("pageerror",e=>console.error(e.message));
 await page.goto("http://localhost:3000/promo/spectator-demo.html",{waitUntil:"networkidle"});
 await page.waitForFunction(()=>typeof window.setPosition==="function");
 await page.evaluate(()=>document.fonts.ready);
 fs.mkdirSync(dir,{recursive:true});
 const pos=async (i,e)=>{
  await page.evaluate(pair=>window.setPosition(pair),[i,e]);
  await page.waitForFunction(([n,t])=>{
   const stage=document.querySelector(".broadcast-stage");
   return stage?.dataset.position===String(n) && stage.dataset.elapsed===String(t);
  },[i,e]);
 };
 const shot=async name=>page.screenshot({path:dir+"/"+name+".png",animations:"disabled"});
 for(let i=0;i<=moves.length;i++){
  const duration=i===moves.length?1:times[i]-(times[i-1]??11);
  for(let elapsed=0;elapsed<duration;elapsed++){
   await pos(i,elapsed);
   await shot(i+"-"+elapsed);
  }
  if(i===moves.length)break;
  const m=moves[i];
  await page.evaluate(({from,to})=>{
   const squares=[...document.querySelectorAll(".review-square")],board=document.querySelector(".review-board");
   const ix=s=>(8-Number(s[1]))*8+s.charCodeAt(0)-97;
   const a=squares[ix(from)],b=squares[ix(to)],piece=a.querySelector(".review-piece");
   if(!piece)return;
   const ar=a.getBoundingClientRect(),br=b.getBoundingClientRect(),rr=board.getBoundingClientRect();
   const clone=piece.cloneNode(true);clone.className="broadcast-moving review-piece";
   Object.assign(clone.style,{position:"absolute",left:(ar.left-rr.left-board.clientLeft)+"px",top:(ar.top-rr.top-board.clientTop)+"px",width:ar.width+"px",height:ar.height+"px",zIndex:30,pointerEvents:"none"});
   clone.dataset.dx=br.left-ar.left;clone.dataset.dy=br.top-ar.top;
   piece.style.visibility="hidden";const target=b.querySelector(".review-piece");if(target)target.style.visibility="hidden";
   board.querySelectorAll(".thought-bubble,.thought-dot").forEach(e=>e.style.visibility="hidden");
   board.querySelectorAll(".move-annotation").forEach(e=>e.style.visibility="hidden");
   board.appendChild(clone);
  },m);
  for(let k=1;k<=8;k++){
   await page.evaluate(f=>{let e=document.querySelector(".broadcast-moving");if(e)e.style.transform="translate("+Number(e.dataset.dx)*f+"px,"+Number(e.dataset.dy)*f+"px)"},k/9);
   await shot(String(i).padStart(2,"0")+"-m"+k);
  }
  await page.evaluate(()=>{let e=document.querySelector(".broadcast-moving");if(e)e.remove();document.querySelectorAll(".review-piece,.thought-bubble,.thought-dot,.move-annotation").forEach(e=>e.style.visibility="")});
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
