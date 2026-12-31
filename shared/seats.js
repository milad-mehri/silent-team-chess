export const groupLimit = 4;

export function seatsFor(pieces, mode, ids) {
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length)
    throw Error("Select distinct pieces.");
  const chosen = ids.map((id) => pieces.find((p) => p.id === id));
  if (chosen.some((p) => !p)) throw Error("That piece does not exist.");
  const first = chosen[0];
  if (chosen.some((p) => p.color !== first.color))
    throw Error("Choose pieces on one team.");
  if (mode === "single" && chosen.length === 1) return chosen;
  if (mode === "group" && chosen.length >= 2 && chosen.length <= groupLimit)
    return chosen;
  if (mode === "type" && chosen.length === 1)
    return pieces.filter(
      (p) => p.color === first.color && p.type === first.type,
    );
  throw Error("Choose one piece, two to four pieces, or one piece type.");
}
