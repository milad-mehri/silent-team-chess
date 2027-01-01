export const groupLimit = 16;
export const validPieceLimit = (n) => Number.isInteger(n) && n >= 1 && n <= 16;

export function seatsFor(pieces, mode, ids, limit = 4) {
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length)
    throw Error("Select distinct pieces.");
  const chosen = ids.map((id) => pieces.find((p) => p.id === id));
  if (chosen.some((p) => !p)) throw Error("That piece does not exist.");
  const first = chosen[0];
  if (chosen.some((p) => p.color !== first.color))
    throw Error("Choose pieces on one team.");
  if (mode === "single" && chosen.length === 1) return chosen;
  if (mode === "group" && validPieceLimit(limit) && chosen.length <= limit)
    return chosen;
  if (mode === "type" && chosen.length === 1)
    return pieces.filter(
      (p) => p.color === first.color && p.type === first.type,
    );
  throw Error("Choose pieces within the room limit or one piece type.");
}
