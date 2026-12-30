const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas"),
  fs = require("fs"),
  { spawn } = require("child_process"),
  { once } = require("events");
GlobalFonts.registerFromPath(
  "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
  "Club",
);
GlobalFonts.registerFromPath(
  "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
  "Bold",
);
const V = process.argv[2] === "vertical",
  W = V ? 1080 : 1920,
  H = V ? 1920 : 1080,
  cv = createCanvas(W, H),
  c = cv.getContext("2d"),
  art = {},
  ink = "#12352b",
  cream = "#fff8e7",
  gold = "#ffce53",
  red = "#ff8259",
  green = "#79965a";
const clamp = (n) => Math.max(0, Math.min(1, n)),
  ease = (n) => 1 - (1 - clamp(n)) ** 3;
function box(x, y, w, h, fill, r = 16) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function say(s, x, y, size, color = ink, font = "Bold", max = 900) {
  c.font = size + "px " + font;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(s, x, y, max);
}
function img(id, x, y, s, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.drawImage(art[id], -s / 2, -s / 2, s, s);
  c.restore();
}

const mint = "#82e0bf",
  black = "#0d2822";
const scenes = [
  [0, "Chess, played", "in teams.", "Each player controls", "just one piece."],
  [
    3.7,
    "You’re on",
    "Team White.",
    "You control the knight.",
    "Mia controls a pawn.",
  ],
  [
    7.8,
    "No talking.",
    "No signals.",
    "You share one clock.",
    "It ticks while you wait.",
  ],
  [
    11.4,
    "You both want",
    "to move.",
    "One move per team turn.",
    "Who goes first?",
  ],
  [
    15,
    "Mia moves",
    "first.",
    "Her move ends White’s turn.",
    "Your knight has to wait.",
  ],
  [19.1, "Black gets", "a turn.", "White can move again", "after Black plays."],
  [
    22.3,
    "This time,",
    "you go first.",
    "Your move counts.",
    "Now Mia has to wait.",
  ],
];
function label(s, x, y, col, w = 136) {
  box(x - w / 2 - 3, y - 25, w + 6, 54, black, 15);
  box(x - w / 2, y - 23, w, 46, col, 13);
  say(s, x, y + 1, 29, black);
}
function arrow(x, y, xx, yy, col) {
  const d = Math.hypot(xx - x, yy - y);
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(yy - y, xx - x));
  for (const [fill, p] of [
    [ink, 5],
    [col, 0],
  ]) {
    c.beginPath();
    c.moveTo(40, -9 - p);
    c.lineTo(d - 36 - p, -9 - p);
    c.lineTo(d - 36 - p, -26 - p);
    c.lineTo(d + p * 1.6, 0);
    c.lineTo(d - 36 - p, 26 + p);
    c.lineTo(d - 36 - p, 9 + p);
    c.lineTo(40, 9 + p);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  c.restore();
}
function frame(t) {
  const end = t >= 26.2,
    dark = end || (t >= 15 && t < 19.1),
    fg = dark ? cream : ink;
  box(0, 0, W, H, dark ? ink : cream, 0);
  for (let j = 0; j < 60; j++)
    box(j * 32, j % 2 ? 1048 : 0, 32, 32, dark ? "#315347" : "#e7e3cd", 0);
  if (end) {
    const v = ease((t - 26.2) / 0.42);
    img(
      "mascot",
      960,
      303 + 6 * Math.cos(5 * t),
      420 * v,
      0.07 * Math.sin(t * 4),
    );
    say("Silent Team Chess", 960, 615, 145, cream, "Club", 1640);
    say(
      "Pick a piece. Invite friends. AI fills the other spots.",
      960,
      766,
      52,
      gold,
      "Bold",
      1690,
    );
    box(730, 861, 460, 92, gold, 46);
    say("Play a round", 960, 909, 46);
    return;
  }
  const [start, l1, l2, l3, l4] = scenes.filter((s) => s[0] <= t).at(-1);
  const cx = 1412,
    dy = (1 - ease((t - start) / 0.28)) * 28;
  say("S I L E N T   T E A M   C H E S S", cx, 148, 28, fg);
  say(l1, cx, 323 + dy, 100, fg, "Club", 864);
  say(l2, cx, 439 + dy, 100, dark ? gold : "#296047", "Club", 864);
  say(l3, cx, 605, 51, fg, "Bold", 870);
  say(l4, cx, 674, 51, fg, "Bold", 870);
  const blackTurn = (t >= 15.24 && t < 20.6) || t >= 23.82;
  const m = ease((t - 14.73) / 0.51),
    opp = ease((t - 20) / 0.6),
    me = ease((t - 23.25) / 0.57);
  const show = t >= 3.7,
    seeMia = t >= 5.1;
  const xx = (f) => 142 + f * 106,
    yy = (r) => 169 + r * 106;
  box(77, 104, 872, 872, dark ? cream : ink, 26);
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      let col = (r + f) % 2 ? green : "#eeeed2";
      if (
        show &&
        ((f === 6 && r === 7 && me < 1) || (f === 5 && r === 5 && me === 1))
      )
        col = gold;
      if (seeMia && f === 4 && ((r === 6 && m < 1) || (r === 4 && m === 1)))
        col = mint;
      if (t >= 19.1 && t < 22.3 && f === 4 && r === (opp === 1 ? 3 : 1))
        col = red;
      box(xx(f) - 53, yy(r) - 53, 107, 107, col, 0);
    }
  if ((t >= 11.7 && t < 14.8) || (t >= 22.3 && t < 23.3))
    arrow(xx(6), yy(7), xx(5), yy(5), gold);
  if (t >= 12.55 && t < 14.8) arrow(xx(4), yy(6), xx(4), yy(4), mint);
  for (const r of [0, 1, 6, 7])
    for (let f = 0; f < 8; f++) {
      let k = r === 7 && f === 6,
        p = r === 6 && f === 4,
        b = r === 1 && f === 4;
      const id =
        (r < 2 ? "b" : "w") + (r === 1 || r === 6 ? "p" : "rnbqkbnr"[f]);
      const x = xx(f - (k ? me : 0)),
        y =
          yy(r + (b ? 2 * opp : p ? -2 * m : k ? -2 * me : 0)) -
          (k ? Math.sin(me * Math.PI) * 55 : 0);
      if (show && !k && !p && !(b && t >= 19.1 && t < 22.3))
        c.globalAlpha = 0.64;
      img(id, x, y, 103);
      c.globalAlpha = 1;
    }
  if (show) label("YOU", xx(6 - me), yy(7 - 2 * me) + 33, gold, 108);
  if (seeMia) label("MIA", xx(4), yy(6 - 2 * m) + 40, mint, 104);
  if (t < 3.7) {
    label("BLACK TEAM", 513, 388, cream, 270);
    label("WHITE TEAM", 513, 692, gold, 270);
  }
  if (t >= 3.7 && t < 7.8) {
    for (const [i, id, s, col] of [
      [0, "wn", "YOU", gold],
      [1, "wp", "MIA", mint],
    ]) {
      if (i && !seeMia) continue;
      const a = cx - 157 + 314 * i;
      box(a - 142, 796, 284, 126, col, 30);
      img(id, a - 68, 856, 112);
      say(s, a + 51, 859, 42);
    }
  } else if (t >= 7.8) {
    const seconds = blackTurn
      ? t >= 23.82
        ? 60 - Math.floor(5.36 + t - 23.82)
        : 60 - Math.floor(t - 15.24)
      : 60 - Math.floor(Math.min(7.44, t - 7.8) + Math.max(0, t - 20.6));
    box(cx - 310, 798, 620, 130, black, 32);
    say(blackTurn ? "BLACK’S TURN" : "WHITE’S TURN", cx - 103, 864, 36, cream);
    say(
      seconds === 60 ? "1:00" : "0:" + seconds,
      cx + 176,
      862,
      71,
      blackTurn ? red : gold,
    );
  } else img("mascot", cx, 855, 263, 0.08 * Math.sin(t * 4));
}
(async () => {
  for (const id of [
    "mascot",
    ...["w", "b"].flatMap((k) => [..."prnbqk"].map((i) => k + i)),
  ])
    art[id] = await loadImage("promo/" + id + ".svg");
  const out = "/tmp/chessfilm/" + process.argv[2];
  if (process.argv[3]) {
    for (let t of [1, 6, 10, 14, 17, 21, 24, 28]) {
      frame(t);
      fs.writeFileSync(out + t + ".jpg", cv.toBuffer("image/jpeg", 90));
    }
    return;
  }
  const ff = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-s",
      W + "x" + H,
      "-r",
      "24",
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-threads",
      "4",
      "-preset",
      "veryfast",
      "-crf",
      "17",
      "-pix_fmt",
      "yuv420p",
      out + ".mp4",
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  for (let i = 0; i < 720; i++) {
    frame(i / 24);
    if (!ff.stdin.write(Buffer.from(cv.data()))) await once(ff.stdin, "drain");
  }
  ff.stdin.end();
})();
