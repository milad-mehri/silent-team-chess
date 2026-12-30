import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { Piece } from "../src/appearance";
import { Mascot } from "../src/Lobby";
import fs from "node:fs";
for (const color of "wb")
  for (const type of "prnbqk") {
    const svg = render(<Piece type={type} color={color} />)
      .replace(
        "<svg ",
        '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" fill="' +
          (color === "w" ? "#fffaf0" : "#31433c") +
          '" stroke="#112820" ',
      )
      .replaceAll(
        'class="piece-line"',
        'fill="none" stroke="' + (color === "w" ? "#2b4238" : "#c6cfbb") + '"',
      );
    fs.writeFileSync("promo/" + color + type + ".svg", svg);
  }
fs.writeFileSync(
  "promo/mascot.svg",
  render(<Mascot />)
    .replace(
      "<svg ",
      '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="700" ',
    )
    .replaceAll("currentColor", "#112e26"),
);
