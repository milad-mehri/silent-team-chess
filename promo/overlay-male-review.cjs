const { createCanvas } = require("@napi-rs/canvas");
const fs = require("node:fs");
const directory = "/tmp/chessfilm/male-review";
const notes = require(directory + "/captions.json");
const list = [];
let previous = 0;
function frame(start, end, label, text) {
  if (start === end) return;
  const canvas = createCanvas(310,180);
  const ctx = canvas.getContext("2d");
  ctx.font = "500 22px Arial";
  ctx.fillStyle = start === 46 ? "#aa372e" : "#344938";
  if (label) {
    ctx.font = "bold 17px Arial";
    ctx.fillStyle = "#a14625";
    ctx.fillText("Ⅱ  Replay paused", 0, 19);
    ctx.fillStyle = "#344938";
    ctx.font = "500 22px Arial";
  }
  let line = "", y = label ? 52 : 28;
  for (const word of text.split(" ")) {
    if (ctx.measureText(line + word).width > 280) {
      ctx.fillText(line, 0, y);
      y += 28;
      line = "";
    }
    line += word + " ";
  }
  ctx.fillText(line, 0, y);
  const path = directory + "/" + start + ".png";
  fs.writeFileSync(path, canvas.toBuffer("image/png"));
  list.push("file '" + path + "'", "option framerate 20", "duration " + (end-start));
}
for (const [start,end,label,text] of notes) {
  frame(previous,start,"","");
  frame(start,end,label,text);
  previous = end;
}
list.push("file '" + directory + "/209.png'");
fs.writeFileSync(directory + "/overlay.txt",list.join("\n")+"\n");
