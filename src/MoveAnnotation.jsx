import React from "react";

const symbols = {
  Best: "★",
  Good: "✓",
  Inaccuracy: "?!",
  Mistake: "?",
  Blunder: "??",
};

export function moveQuality(move) {
  if (!move) return null;
  if (move.quality) return move.quality;
  if (move.san?.endsWith("#")) return "Best";
  const loss = move.evaluationLoss;
  if (!Number.isFinite(loss)) return null;
  if (loss >= 2.5) return "Blunder";
  if (loss >= 1) return "Mistake";
  if (loss >= 0.5) return "Inaccuracy";
  return "Good";
}

export default function MoveAnnotation({ move }) {
  const quality = moveQuality(move);
  if (!quality || !symbols[quality]) return null;
  return (
    <span
      className={"move-annotation " + quality.toLowerCase()}
      title={quality}
      aria-label={quality}
    >
      {symbols[quality]}
    </span>
  );
}
