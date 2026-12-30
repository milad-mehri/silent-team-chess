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
const names =
  "ASH BEN CAL DEE ELI FOX GUS HAL IAN JAY KAI LEO MAX NIA OLI PAM QUIN RAE SOL TIA UMA VAL WES XAN YAS ZOE SAM LIV BO KIT LU RIO".split(
    " ",
  );
const rows = ["rnbqkbnr", "pppppppp", "", "", "", "", "pppppppp", "rnbqkbnr"];
const scenes = [
  [0, "Imagine playing", "chess…", "You’re the knight."],
  [2.7, "You control", "ONE piece.", "Everyone else has a mind of their own."],
  [5.7, "No talking.", "One team clock.", "The first move takes the turn."],
  [8, "Two ways", "to win.", "White to move"],
  [14.7, "The pawn", "went first.", "There goes your turn."],
  [16.6, "And there goes", "your queen.", "Black plays Bxc3."],
  [18.6, "Captured?", "Take the rook.", "Tap + to take over an AI teammate."],
  [21.1, "Checkmate.", "Finally.", "Re8#   /   White wins"],
  [
    23.2,
    "Invite friends.",
    "Fill in with AI.",
    "Play together or watch both teams.",
  ],
  [25.1, "Replay the", "chaos.", "See who moved and who waited."],
];
function frame(t) {
  const end = t >= 27,
    dark = end || (t >= 8 && t < 18.6) || (t >= 21.1 && t < 23.2),
    fg = dark ? cream : ink,
    bg = dark ? ink : cream;
  box(0, 0, W, H, bg, 0);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < Math.ceil(W / 28); j++)
      if ((i + j) % 2 === 0)
        box(j * 28, i ? H - 28 : 0, 28, 28, dark ? "#2c5143" : "#e6e2ca", 0);
  if (end) {
    const s = ease((t - 27) / 0.45);
    img(
      "mascot",
      W / 2,
      (V ? 670 : 320) - 40 * s + 8 * Math.sin(t * 6),
      (V ? 590 : 440) * s,
      0.08 * Math.sin(5 * t),
    );
    say(
      "Silent Team Chess",
      W / 2,
      V ? 1050 : 604,
      V ? 99 : 145,
      cream,
      "Club",
      W * 0.89,
    );
    say(
      "32 minds. One board. No talking.",
      W / 2,
      V ? 1190 : 756,
      V ? 47 : 60,
      gold,
      "Bold",
      W * 0.88,
    );
    if (t > 27.65) {
      box(W / 2 - 230, V ? 1320 : 844, 460, 106, gold, 53);
      say("Pick your piece", W / 2, V ? 1375 : 899, 49);
    }
    return;
  }
  const [start, l1, l2, sub] = scenes.filter((a) => a[0] <= t).at(-1),
    cx = V ? 540 : 1420,
    cy = V ? 210 : 320,
    sz = V ? 92 : 88;
  const x = V ? 540 : 505,
    y = V ? 935 : 540,
    b = V ? 920 : 848,
    u = b / 8;
  const scale =
    t < 2.7
      ? 1 + 1.45 * (1 - ease(t / 2.6))
      : 1 + 0.022 * Math.sin((t - start) * 1.2);
  c.save();
  c.beginPath();
  c.roundRect(x - b / 2 - 12, y - b / 2 - 12, b + 24, b + 24, 25);
  c.clip();
  c.translate(x, y);
  c.scale(scale, scale);
  c.translate((1 / scale - 1) * (-2.5 * u), (1 / scale - 1) * 3.5 * u);
  box(-b / 2 - 14, -b / 2 - 14, b + 28, b + 28, dark ? cream : ink, 0);
  const pos = (f, r) => [(f - 3.5) * u, (r - 3.5) * u];
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      let col = (r + f) % 2 ? green : "#ecebd2";
      if (t < 5.7 && f === 1 && r === 7) col = gold;
      if ((t >= 8 && t < 23.2) || t >= 25.1) {
        if (
          ((t < 16.9 || t >= 25.1) && f === 2 && r === 5) ||
          (f === 4 && r === (t >= 21.1 && t < 23.2 ? 0 : 7))
        )
          col = gold;
        if (t >= 14.7 && t < 18.6 && f === 0 && r === 4) col = red;
      }
      box((f - 4) * u, (r - 4) * u, u + 1, u + 1, col, 0);
    }
  function piece(id, f, r, rot = 0) {
    img(id, ...pos(f, r), u * 0.97, rot);
  }
  if (t < 8 || (t >= 23.2 && t < 25.1)) {
    let n = 0;
    rows.forEach((row, r) =>
      [...row].forEach((p, f) => {
        piece((r < 2 ? "b" : "w") + p, f, r);
        let [a, d] = pos(f, r);
        if ((t >= 2.7 && t < 5.7) || t >= 23.2 || (r === 7 && f === 1)) {
          if (t < 2.7 || t >= start + n * 0.018) {
            box(
              a - u * 0.41,
              d + u * 0.19,
              u * 0.82,
              u * 0.29,
              r === 7 && f === 1 ? gold : ink,
              6,
            );
            say(
              t >= 23.2 && n % 3 ? "AI" : r === 7 && f === 1 ? "YOU" : names[n],
              a,
              d + u * 0.34,
              u * 0.19,
              r === 7 && f === 1 ? ink : cream,
            );
          }
        }
        n++;
      }),
    );
    if ((t >= 5.7 && t < 8) || t >= 23.2) {
      box(-277, -60, 554, 120, ink, 18);
      say(
        t < 8
          ? "0:0" + Math.ceil(9 - (t - 5.7)) + "   •   WHITE"
          : "ROOM   /   JOIN",
        0,
        0,
        53,
        gold,
      );
    }
  } else {
    const review = t >= 25.1,
      step = review ? 0 : ease((t - 14.7) / 0.4),
      cap = review ? 0 : ease((t - 16.6) / 0.4),
      mate = review ? 0 : ease((t - 21.1) / 0.5);
    piece("bk", 6, 0);
    for (let f = 5; f <= 7; f++) piece("bp", f, 1);
    piece("wk", 7, 7);
    piece("wp", 0, 6 - 2 * step);
    if (cap < 0.8) piece("wq", 2, 5, cap * 0.4);
    piece("bb", 3 - cap, 4 + cap);
    piece("wr", 4, 7 - 7 * mate);
    if ((t >= 8 && t < 14.7) || review) {
      for (const [f, r] of [
        [2, 5],
        [4, 7],
      ]) {
        let [a, d] = pos(f, r);
        c.strokeStyle = "#1d6555";
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(a, d - u * 0.55);
        c.lineTo(a, -3.45 * u);
        c.stroke();
        say("▲", a, -3.5 * u, 56, "#1d6555");
      }
    }
    if (t >= 18.6 && t < 21.1) {
      let [a, d] = pos(4, 7);
      box(a + 18, d - 68, 56, 56, gold, 24);
      say("+", a + 46, d - 42, 48);
    }
    if (mate === 1) {
      box(-220, -60, 440, 120, ink);
      say("WHITE WINS", 0, 0, 51, gold);
    }
  }
  c.restore();
  const dy = 32 * (1 - ease((t - start) / 0.29));
  say(
    "S I L E N T   T E A M   C H E S S",
    cx,
    V ? 95 : cy - 143,
    25,
    dark ? gold : ink,
  );
  say(l1, cx, cy + dy, sz, fg, "Club", V ? 960 : 805);
  say(
    l2,
    cx,
    cy + sz * 1.15 + dy,
    sz,
    dark ? gold : "#33624b",
    "Club",
    V ? 950 : 805,
  );
  say(sub, cx, V ? 1485 : cy + 213, V ? 43 : 37, fg, "Bold", V ? 935 : 810);
  const lines =
    (t >= 8 && t < 14.7) || t >= 25.1
      ? [
          ["wq", "I’ll let the rook win it."],
          ["wr", "Maybe the queen sees it."],
          ["wp", "Screw it. I’m going."],
        ]
      : [];
  lines.forEach(([id, line], i) => {
    let p = ease((t - start - (t >= 25 ? 0.12 : 2.12) * i) / 0.32);
    if (!p) return;
    let a = cx + 75 * (1 - p),
      d = (V ? 1575 : 650) + i * (V ? 86 : 109);
    c.globalAlpha = p;
    box(a - 393, d - 37, 786, 80, i === 2 ? gold : cream, 22);
    img(id, a - 338, d, 74);
    say(line, a + 33, d + 4, 40, ink, "Bold", 650);
    c.globalAlpha = 1;
  });
  if (!lines.length) {
    img(
      "mascot",
      cx,
      (V ? 1660 : 775) + 10 * Math.sin(t * 5),
      V ? 240 : 335,
      0.1 * Math.sin(t * 4),
    );
  }
}
(async () => {
  for (const id of [
    "mascot",
    ...["w", "b"].flatMap((k) => [..."prnbqk"].map((i) => k + i)),
  ])
    art[id] = await loadImage("promo/" + id + ".svg");
  const out = "/tmp/chessfilm/" + process.argv[2];
  if (process.argv[3]) {
    for (let t of [1, 4, 13.5, 19, 28]) {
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
    if (!ff.stdin.write(cv.data())) await once(ff.stdin, "drain");
  }
  ff.stdin.end();
})();
